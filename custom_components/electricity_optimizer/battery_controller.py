"""Plans and controls the house battery: normal / hold / charge from grid."""

from __future__ import annotations

from datetime import datetime, timedelta
import logging
import math
from typing import Any

from homeassistant.core import HomeAssistant
from homeassistant.exceptions import HomeAssistantError
from homeassistant.util import dt as dt_util

from .commands import async_run_command
from .runtime_state import RuntimeStateStore

MODE_LABEL = {"normal": "normal", "hold": "hold", "charge": "lad fra net"}
from .const import BATTERY_MODES, GRID_VOLTAGE
from .cost import price_now
from .ev_controller import Context, Slot, cheapest_window, longest_run, remember_slot
from .storage import BatteryStore

_LOGGER = logging.getLogger(__name__)


RESTART_MARGIN_SOC = 2.0  # % below the target / max SoC before a stopped grid charge starts again


def _day_entry(cfg: dict[str, Any], when: datetime) -> dict[str, Any]:
    schedule = cfg.get("schedule") or []
    if len(schedule) == 7:
        return schedule[when.weekday()]
    return {"enabled": True, "grid_charge": cfg.get("grid_charge_enabled", False), "ready_by": "17:00", "target_soc": None}


def next_battery_deadline(now: datetime, cfg: dict[str, Any]) -> tuple[datetime | None, int | None]:
    """Next enabled day with a target SoC and a deadline still ahead."""
    schedule = cfg.get("schedule") or []
    if len(schedule) != 7:
        return None, None
    for offset in range(8):
        day = now + timedelta(days=offset)
        entry = schedule[day.weekday()]
        if not entry["enabled"] or entry["target_soc"] is None or not entry["grid_charge"]:
            continue
        hh, mm = (int(p) for p in entry["ready_by"].split(":"))
        deadline = day.replace(hour=hh, minute=mm, second=0, microsecond=0)
        if deadline > now:
            return deadline, int(entry["target_soc"])
    return None, None


def plan_battery(
    now: datetime,
    slots: list[Slot],
    soc: float,
    cfg: dict[str, Any],
    forecast: dict[Any, float] | None = None,
    continue_now: bool = False,
) -> dict[str, Any] | None:
    """Assign a mode to every known future slot.

    hold:   only with the `hold_cheap` option: price below the day's mean and a later slot is at least
            `spread_threshold` dearer. Without it the battery is never held by the plan, so it always
            discharges when the house needs it.
    charge: (a) grid charging allowed that day, room in the battery, and the cheapest slots whose price
            is at least `spread_threshold` below the (efficiency-adjusted) average of the dearest later
            slots; or (b) the cheapest slots needed to reach the weekly schedule's target SoC before its
            deadline.
    normal: everything else, and every slot on a day that is switched off in the schedule.

    Grid charging on a day is also skipped when a solar forecast for that day is known and at least
    `grid_charge_max_forecast_kwh` (when that limit is set).

    With the `contiguous` option each of (a) and (b) picks one unbroken block of slots (the cheapest
    block that is long enough) instead of the cheapest single slots. `continue_now` tells that the
    battery is grid charging in such a block right now, so the block is finished rather than moved.
    For (a) the longest block of profitable slots is used when none is long enough; for (b) the
    cheapest single slots are used when no unbroken block before the deadline is long enough.
    """
    candidates = [s for s in slots if s.end > now]
    if not candidates:
        return None
    # a SoC that wobbles by 1 % around the target must not start and stop grid charging every minute:
    # a charge that is not running starts only when the SoC is RESTART_MARGIN_SOC below the limit
    margin = 0.0 if continue_now else RESTART_MARGIN_SOC
    thr = cfg["spread_threshold"]
    eff = cfg["efficiency"]
    forecast = forecast or {}
    limit = cfg.get("grid_charge_max_forecast_kwh")

    def grid_allowed(when: datetime) -> bool:
        entry = _day_entry(cfg, when)
        if not entry["enabled"] or not entry["grid_charge"]:
            return False
        if limit is not None:
            fc = forecast.get(when.date())
            if fc is not None and fc >= limit:
                return False
        return True

    by_day: dict[Any, list[float]] = {}
    for s in slots:
        by_day.setdefault(s.start.date(), []).append(s.price)
    day_mean = {d: sum(v) / len(v) for d, v in by_day.items()}

    contiguous = bool(cfg.get("contiguous"))
    current = next((s for s in candidates if s.start <= now < s.end), None)
    anchor = current.start if continue_now and current else None

    def usable(s: Slot) -> float:
        return max(0.0, (s.end - max(s.start, now)).total_seconds() / 3600)

    modes: dict[datetime, str] = {}
    why: dict[datetime, str] = {}  # which rule chose a charge slot: "spread" (a) or "target" (b)
    gains: dict[datetime, tuple[float, float]] = {}  # slot -> (average of the dearest later slots, gain per kWh)
    for i, s in enumerate(candidates if cfg.get("hold_cheap") else []):
        if not _day_entry(cfg, s.start)["enabled"]:
            continue
        later = candidates[i + 1 :]
        if not later:
            continue
        later_max = max(x.price for x in later)
        if s.price < day_mean[s.start.date()] and later_max - s.price >= thr:
            modes[s.start] = "hold"

    charge_hours = 0.0
    if soc < cfg["max_soc"] - margin:
        room_kwh = (cfg["max_soc"] - soc) / 100 * cfg["capacity_kwh"]
        charge_hours = room_kwh / cfg["max_charge_kw"]
        slot_hours = candidates[0].hours or 1.0
        n_expensive = max(1, math.ceil(charge_hours / slot_hours))
        profitable: list[Slot] = []
        for i, s in enumerate(candidates):
            later = candidates[i + 1 :]
            if not later or not grid_allowed(s.start):
                continue
            dearest = sorted((x.price for x in later), reverse=True)[:n_expensive]
            dear = sum(dearest) / len(dearest)
            gains[s.start] = (dear, dear * eff - s.price)
            if dear * eff - s.price >= thr:
                profitable.append(s)
        if contiguous:
            block = cheapest_window(profitable, charge_hours, usable, anchor) or longest_run(profitable, usable, anchor)
            for s in block:
                modes[s.start] = "charge"
                why[s.start] = "spread"
        else:
            remaining = charge_hours
            for s in sorted(profitable, key=lambda s: (s.price, s.start)):
                if remaining <= 0:
                    break
                modes[s.start] = "charge"
                why[s.start] = "spread"
                remaining -= usable(s)

    # (b) weekly schedule target: reach target_soc before the deadline in the cheapest slots.
    # Hours before the deadline without a known price are padded with estimated slots (shown dimmed).
    deadline, target = next_battery_deadline(now, cfg)
    target_hours = 0.0
    extra: list[Slot] = []
    if deadline is not None:
        duration = candidates[0].end - candidates[0].start
        estimate = sum(x.price for x in slots) / len(slots)
        cursor = candidates[-1].end
        while cursor < deadline:
            extra.append(Slot(cursor, cursor + duration, estimate, estimated=True))
            cursor += duration
    if deadline is not None and target is not None and soc < target - margin:
        need_kwh = (target - soc) / 100 * cfg["capacity_kwh"]
        target_hours = need_kwh / cfg["max_charge_kw"]
        before = [s for s in candidates if s.start < deadline]
        pool = before + extra

        def before_deadline(s: Slot) -> float:
            return max(0.0, (min(s.end, deadline) - max(s.start, now)).total_seconds() / 3600)

        remaining = target_hours
        if contiguous:
            block = cheapest_window([s for s in pool if grid_allowed(s.start)], target_hours, before_deadline, anchor)
            if block is not None:
                remaining = 0.0
                for s in block:
                    modes[s.start] = "charge"
                    why.setdefault(s.start, "target")
        for s in sorted(pool, key=lambda s: (s.price, s.start)):
            if remaining <= 0:
                break
            if not grid_allowed(s.start):
                continue
            avail = max(0.0, (min(s.end, deadline) - max(s.start, now)).total_seconds() / 3600)
            if avail <= 0:
                continue
            modes[s.start] = "charge"
            why.setdefault(s.start, "target")
            remaining -= avail

    today = _day_entry(cfg, now)
    auto_mode = modes.get(current.start, "normal") if current else "normal"
    if not today["enabled"]:
        auto_mode = "normal"
    later_max = max((s.price for s in candidates if current and s.start > current.start), default=None)
    fc_today = forecast.get(now.date())
    fc_tomorrow = forecast.get((now + timedelta(days=1)).date())
    gain = gains.get(current.start) if current else None
    return {
        # the numbers behind the decision for the slot we are in, for the command log
        "now": {
            "rule": why.get(current.start) if current and auto_mode == "charge" else None,
            "grid_allowed": grid_allowed(now),
            "dearest_later": gain[0] if gain else None,
            "gain": gain[1] if gain else None,
            "threshold": thr,
            "efficiency": eff,
            "contiguous": contiguous,
            "prices_until": candidates[-1].end.isoformat(),
            "slots": len(candidates),
        },
        "auto_mode": auto_mode,
        "day_enabled": bool(today["enabled"]),
        "grid_charge_today": bool(today["grid_charge"]),
        "forecast": {
            "limit": limit,
            "today": fc_today,
            "tomorrow": fc_tomorrow,
            "blocked_today": limit is not None and fc_today is not None and fc_today >= limit,
            "blocked_tomorrow": limit is not None and fc_tomorrow is not None and fc_tomorrow >= limit,
        },
        "deadline": deadline.isoformat() if deadline else None,
        "target_soc": target,
        "target_hours": round(target_hours, 2),
        "current_price": current.price if current else None,
        "day_mean": day_mean.get(current.start.date()) if current else None,
        "later_max": later_max,
        "charge_hours": round(charge_hours, 2),
        "plan": [
            {
                "start": s.start.isoformat(),
                "end": s.end.isoformat(),
                "price": s.price,
                "mode": modes.get(s.start, "normal"),
                "estimated": s.estimated,
            }
            for s in candidates + extra
        ],
    }


class BatteryController:
    """Evaluates the battery plan and sends mode commands when the mode changes."""

    def __init__(self, hass: HomeAssistant, store: BatteryStore, price_entity: str) -> None:
        self.hass = hass
        self.store = store
        self.price_entity = price_entity
        self.runtime: dict[str, Any] = {}
        self._active: str | None = None  # last commanded mode
        self._retry_at: datetime | None = None  # last re-sent command after an inverter mismatch
        self._last_soc: tuple[str, float] | None = None  # (SoC entity, last value it reported)
        self._recent: list[dict[str, Any]] = []  # the mode in the price slots that just passed
        self.notifier = None  # set by __init__
        self.state: RuntimeStateStore | None = None  # set by __init__

    def restore(self) -> None:
        """After a restart: trust the last commanded mode instead of stopping everything to resync."""
        if self.state is None:
            return
        saved = self.state.data.get("battery", {})
        if saved.get("last_soc") is not None and saved.get("last_soc_entity"):
            try:
                self._last_soc = (str(saved["last_soc_entity"]), float(saved["last_soc"]))
            except (TypeError, ValueError):
                pass
        if isinstance(saved.get("recent"), list):
            self._recent = [e for e in saved["recent"] if isinstance(e, dict) and "start" in e and "end" in e and e.get("mode") in BATTERY_MODES]
        active = saved.get("active")
        if active in ("normal", "hold", "charge"):
            self._active = active
            # a contiguous charging block under way is recognised and finished (see compute)
            self.runtime["mode"] = active
            self.runtime["status"] = saved.get("status")
            _LOGGER.info("Restored battery mode %s after restart", active)

    def _persist(self) -> None:
        if self.state is not None:
            self.state.data.setdefault("battery", {}).update(active=self._active, status=self.runtime.get("status"), recent=self._recent)
            self.state.save()

    def _remember_soc(self, cfg: dict[str, Any], soc: float | None) -> float | None:
        """Keep the last value the SoC sensor reported (also across restarts) and return it.

        Only for display: while the sensor is unavailable the panel shows this instead of nothing.
        The value belongs to the sensor it came from, so it is dropped when another sensor is chosen.
        """
        entity = cfg["soc_entity"]
        if self._last_soc is not None and self._last_soc[0] != entity:
            self._last_soc = None
        if soc is not None and (self._last_soc is None or self._last_soc[1] != soc):
            self._last_soc = (entity, soc)
            if self.state is not None:
                self.state.data.setdefault("battery", {}).update(last_soc_entity=entity, last_soc=soc)
                self.state.save()
        return self._last_soc[1] if self._last_soc else None

    def _number(self, entity_id: str) -> float | None:
        if not entity_id:
            return None
        st = self.hass.states.get(entity_id)
        if st is None or st.state in ("unknown", "unavailable"):
            return None
        try:
            return float(st.state)
        except ValueError:
            return None

    def read_live(self) -> dict[str, float | None]:
        """Live sensor values used by the optimizer context."""
        cfg = self.store.battery
        if cfg is None:
            return {"soc": None, "battery_w": None, "grid_w": None}
        soc = self._number(cfg["soc_entity"])
        battery_w: float | None = None
        if cfg["power_entity"]:
            v = self._number(cfg["power_entity"])
            if v is not None:
                battery_w = v * (-1 if cfg["power_sign"] == "discharge_positive" else 1)
        elif cfg["charge_power_entity"] or cfg["discharge_power_entity"]:
            c = self._number(cfg["charge_power_entity"]) or 0.0
            d = self._number(cfg["discharge_power_entity"]) or 0.0
            battery_w = c - d
        grid_w: float | None = None
        if cfg["grid_power_entity"]:
            v = self._number(cfg["grid_power_entity"])
            if v is not None:
                grid_w = v * (-1 if cfg["grid_sign"] == "export_positive" else 1)
        return {"soc": soc, "battery_w": battery_w, "grid_w": grid_w}

    def compute(self, ctx: Context) -> str | None:
        """Plan and decide the intended mode; returns the mode or None when nothing can be done."""
        cfg = self.store.battery
        if cfg is None:
            self.runtime = {}
            return None
        rt = self.runtime
        rt["evaluated_at"] = ctx.now.isoformat()
        soc = ctx.battery_soc
        rt["soc"] = soc
        rt["last_soc"] = self._remember_soc(cfg, soc)
        rt["commands_configured"] = {"charge": bool(cfg["charge_start_entity"]), "hold": bool(cfg["hold_start_entity"])}
        if soc is None:
            rt["status"] = "no_soc"
            rt["plan"] = None
            return None
        # a contiguous block that the battery is charging in right now is finished, not moved (see plan_battery)
        in_block = rt.get("mode") == "charge" and rt.get("status") == "auto"
        plan = plan_battery(ctx.now, ctx.slots, soc, cfg, ctx.solar_forecast_kwh, continue_now=in_block) if ctx.slots else None
        rt["plan"] = plan
        if plan is None:
            rt["status"] = "no_prices"
            rt["mode"] = "normal"
            return None
        if not cfg["enabled"]:
            rt["status"] = "disabled"
            rt["mode"] = "normal"
            self._remember_mode(ctx, "normal")
            return None
        if cfg["override"] != "auto":
            mode = cfg["override"]
            rt["status"] = "override"
        elif not plan["day_enabled"]:
            mode = "normal"
            rt["status"] = "day_off"
        else:
            mode = plan["auto_mode"]
            rt["status"] = "auto"
        if mode == "charge" and soc >= cfg["max_soc"]:
            mode = "normal"
            rt["status"] = "full"
        rt["price_hold"] = None
        margin = cfg.get("discharge_min_margin")
        if mode == "normal" and cfg["override"] == "auto" and margin is not None and ctx.battery_avg_price is not None:
            price = price_now(ctx)
            limit = ctx.battery_avg_price + margin
            if price is not None and price < limit:
                # discharging now would give the energy away for (about) what it cost to store
                mode = "hold"
                rt["status"] = "price_hold"
                rt["price_hold"] = {"price": round(price, 4), "avg": round(ctx.battery_avg_price, 4), "limit": round(limit, 4)}
        rt["mode"] = mode
        rt["session"] = self._session(ctx.now, plan, mode)
        self._remember_mode(ctx, mode)
        return mode

    def _remember_mode(self, ctx: Context, mode: str) -> None:
        """Keep the mode of the slots that just passed, for the panel's 24-hour strip."""
        before = [dict(e) for e in self._recent]
        remember_slot(self._recent, ctx.now, ctx.slots, "mode", mode, BATTERY_MODES.index)
        self.runtime["recent"] = self._recent
        if self._recent != before:
            self._persist()  # the hour that has passed stays in the panel after a restart

    @staticmethod
    def _session(now: datetime, plan: dict[str, Any], mode: str) -> dict[str, Any] | None:
        """The current or next contiguous block of grid-charging slots, for the chart."""
        upcoming = [sl for sl in plan["plan"] if sl["mode"] == "charge" and datetime.fromisoformat(sl["end"]) > now]
        if not upcoming:
            return None
        block = [upcoming[0]]
        for sl in upcoming[1:]:
            if sl["start"] == block[-1]["end"]:
                block.append(sl)
            else:
                break
        start = datetime.fromisoformat(block[0]["start"])
        if mode == "charge" and start <= now:
            start = now
        return {
            "start": start.isoformat(),
            "end": block[-1]["end"],
            "source": "grid",
            "estimated": any(sl.get("estimated") for sl in block),
        }

    async def async_apply(self, ctx: Context, mode: str | None) -> None:
        """Apply the mode after the EV round, honouring the shared rules."""
        cfg = self.store.battery
        if cfg is None:
            return
        rt = self.runtime
        rules = ctx.rules
        # for the panel: a car charges from the grid and the rules want the battery held
        rt["ev_grid_hold_wanted"] = bool(ctx.ev_grid_hold and rules["hold_battery_while_ev_grid_charging"])
        if mode is None:
            return
        if cfg["override"] == "auto":
            if mode == "normal" and ctx.ev_grid_charging and rules["hold_battery_while_ev_grid_charging"]:
                if ctx.ev_grid_hold:
                    mode, rt["status"] = "hold", "ev_hold"
                else:
                    rt["status"] = "ev_feed"  # "Lad nu" and the battery is above its limit: it may discharge into the car
            if mode == "charge" and rules.get("max_total_amps") and rules["grid_priority"] == "ev":
                battery_amps = cfg["max_charge_kw"] * 1000 / (GRID_VOLTAGE * 3)
                if ctx.ev_amps_total + battery_amps > rules["max_total_amps"]:
                    mode, rt["status"] = "hold", "fuse_wait"
        rt["mode"] = mode
        if cfg["override"] != "auto":
            reason = "Manuel: " + {"normal": "Normal", "hold": "Hold nu", "charge": "Lad fra net nu"}.get(cfg["override"], cfg["override"])
        elif rt.get("status") == "ev_hold":
            reason = "En elbil lader fra nettet (regel)"
        elif rt.get("status") == "ev_feed":
            reason = "Lad nu: husbatteriet er over øvre grænse og må lade bilen (regel)"
        elif rt.get("status") == "fuse_wait":
            reason = "Hovedsikringen er optaget af elbil"
        elif rt.get("status") == "price_hold":
            reason = "Strømprisen er under batteriets gennemsnitspris plus den valgte prisforskel"
        else:
            reason = {
                "hold": "Prisen er under dagens gennemsnit, og senere timer er dyrere",
                "charge": "Billig time – dyrere senere eller mål-SoC skal nås",
                "normal": "Ingen grund til hold eller netopladning",
            }.get(mode, mode)
        if cfg["override"] == "auto" and (mode == "charge" or self._active == "charge"):
            # going into or out of grid charging: keep the numbers the decision was made on
            detail = self._why(ctx, cfg, rt.get("plan"), mode)
            if detail:
                reason = f"{reason} – {detail}"
                if mode == "charge":
                    rt["charge_why"] = detail
        elif mode == "charge":
            rt["charge_why"] = reason
        try:
            await self._apply(cfg, mode, reason)
            await self._verify_inverter(ctx, cfg, mode)
            if self.notifier is not None:
                self.notifier.clear("cmd:battery")
        except HomeAssistantError as err:
            rt["last_action"] = {"at": ctx.now.isoformat(), "mode": mode, "ok": False, "error": str(err)}
            _LOGGER.warning("Battery: could not switch to %s: %s", mode, err)
            if self.notifier is not None:
                self.notifier.notify("cmd:battery", "Husbatteri-kommando fejlede", f"Kunne ikke skifte husbatteriet til {mode}: {err}")

    @staticmethod
    def _why(ctx: Context, cfg: dict[str, Any], plan: dict[str, Any] | None, mode: str) -> str:
        """The numbers a grid-charging decision was made on, as one line for the command log."""
        if plan is None:
            return ""

        def kr(v: float | None) -> str:
            return "?" if v is None else f"{v:.2f}".replace(".", ",")

        info, fc = plan["now"], plan["forecast"]
        parts: list[str] = []
        if mode == "charge" and info["rule"] == "target":
            parts.append(f"mål-SoC {plan['target_soc']} % inden {plan['deadline'][11:16]} kræver {str(plan['target_hours']).replace('.', ',')} t, og denne time er blandt de billigste")
        elif mode == "charge" and info["rule"] == "spread":
            parts.append(f"prisforskel {kr(info['gain'])} kr (dyreste senere timer {kr(info['dearest_later'])} × {round(info['efficiency'] * 100)} % − nu {kr(plan['current_price'])}) er mindst {kr(info['threshold'])}")
        elif not plan["day_enabled"]:
            parts.append("dagen er slået fra i ugeplanen")
        elif not info["grid_allowed"]:
            parts.append("netopladning er ikke tilladt i dag" + (" (solprognosen er over grænsen)" if fc["blocked_today"] else ""))
        elif info["gain"] is None:
            parts.append("batteriet er fuldt, eller der er ingen senere priser at sammenligne med")
        elif info["gain"] < info["threshold"]:
            parts.append(f"prisforskel {kr(info['gain'])} kr er under {kr(info['threshold'])}")
        else:
            parts.append(f"prisforskel {kr(info['gain'])} kr er nok, men billigere timer er valgt i stedet")
        soc = "?" if ctx.battery_soc is None else f"{ctx.battery_soc:g}".replace(".", ",")
        parts.append(f"SoC {soc} % (maks. {cfg['max_soc']} %)")
        parts.append(f"pris nu {kr(plan['current_price'])} kr")
        if fc["limit"] is not None:
            today = "ukendt" if fc["today"] is None else f"{fc['today']:.1f}".replace(".", ",") + " kWh"
            parts.append(f"solprognose i dag {today} (grænse {fc['limit']:g} kWh)")
        until = datetime.fromisoformat(info["prices_until"])
        parts.append(f"priser kendt til {until.day}.{until.month}. kl. {until:%H:%M} ({info['slots']} tidsrum)")
        if info["contiguous"]:
            parts.append("sammenhængende opladning")
        return " · ".join(parts)

    MISMATCH_W = 250  # discharging (hold) or importing (normal) more than this = the inverter is not doing what we asked
    MISMATCH_GRACE_S = 120  # give the inverter this long to obey a command
    MISMATCH_RETRY_S = 300  # re-send this often while the mismatch persists

    async def _verify_inverter(self, ctx: Context, cfg: dict[str, Any], mode: str) -> None:
        """The inverter does not do what the active mode says (someone changed it by hand, or a command was lost):
        after a grace period the relevant command is sent again, and again every few minutes.

        hold:   the battery still discharges more than MISMATCH_W  -> send hold start again
        normal: the house buys more than MISMATCH_W from the grid while the battery (well above its reserve)
                does not discharge                                   -> send hold stop again (re-enable discharge)
        """
        rt = self.runtime
        mismatch: str | None = None
        action: tuple[str, str] | None = None
        if cfg["hold_start_entity"] and ctx.battery_w is not None:
            if mode == "hold" and ctx.battery_w < -self.MISMATCH_W:
                mismatch = f"Batteriet aflader {round(-ctx.battery_w)} W, selvom det skal holdes"
                action = ("hold", "start")
            elif (
                mode == "normal"
                and ctx.grid_w is not None
                and ctx.grid_w > self.MISMATCH_W
                and ctx.battery_w > -50
                and ctx.battery_soc is not None
                and ctx.battery_soc > cfg["min_soc"] + 5
            ):
                mismatch = f"Batteriet aflader ikke, selvom huset køber {round(ctx.grid_w)} W fra nettet"
                action = ("hold", "stop")
        if mismatch is None or action is None:
            rt["mismatch_since"] = None
            rt["mismatch"] = None
            return
        since = rt.get("mismatch_since")
        if since is None:
            rt["mismatch_since"] = since = ctx.now.isoformat()
        if (ctx.now - datetime.fromisoformat(since)).total_seconds() < self.MISMATCH_GRACE_S:
            return
        rt["mismatch"] = mismatch + " – kommandoen gensendes"
        if self._retry_at is not None and (ctx.now - self._retry_at).total_seconds() < self.MISMATCH_RETRY_S:
            return
        self._retry_at = ctx.now
        label = "Hold" if action[1] == "start" else "Normal"
        _LOGGER.warning("Battery: %s - sending %s again", mismatch, label.lower())
        await self._run(cfg, action[0], action[1], f"{label} gensendes – {mismatch[0].lower()}{mismatch[1:]}")
        rt["last_action"] = {"at": ctx.now.isoformat(), "mode": mode, "ok": True, "sent": [f"{action[0]}:{action[1]}"]}

    async def _run(self, cfg: dict[str, Any], mode: str, action: str, reason: str = "") -> bool:
        start = cfg[f"{mode}_start_entity"]
        if not start:
            return False
        label = {"charge": "lad fra net", "hold": "hold"}[mode]
        if action == "start":
            await async_run_command(self.hass, start, cfg[f"{mode}_start_value"] or None, who="Husbatteri", action=f"{label}: start", reason=reason)
        else:
            await async_run_command(
                self.hass,
                cfg[f"{mode}_stop_entity"],
                cfg[f"{mode}_stop_value"] or None,
                is_stop=True,
                start_entity=start,
                who="Husbatteri",
                action=f"{label}: stop",
                reason=reason,
            )
        return True

    async def _apply(self, cfg: dict[str, Any], mode: str, reason: str = "") -> None:
        if self._active == mode:
            return
        sent: list[str] = []
        # Stop the previous mode first (both modes on first run, since the inverter state is unknown).
        for old in ("charge", "hold") if self._active is None else (self._active,):
            if old in ("charge", "hold") and old != mode and await self._run(cfg, old, "stop", f"Skifter til {MODE_LABEL.get(mode, mode)}: {reason}"):
                sent.append(f"{old}:stop")
        if mode in ("charge", "hold") and await self._run(cfg, mode, "start", reason):
            sent.append(f"{mode}:start")
        self._active = mode
        self._persist()
        self.runtime["last_action"] = {
            "at": dt_util.now().isoformat(),
            "mode": mode,
            "ok": True,
            "sent": sent,
        }
        if sent:
            _LOGGER.info("Battery: switched to %s (%s)", mode, ", ".join(sent))

    def reset(self) -> None:
        """Forget the last commanded mode (after config changes)."""
        self._active = None
        self._persist()
