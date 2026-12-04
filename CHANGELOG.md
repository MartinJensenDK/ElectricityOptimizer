# Changelog

Alle ændringer i Electricity Optimizer. Afsnittet for en version bruges som release notes på GitHub og vises i HACS, når du opdaterer.

## 0.64.1

- "Energi i dag": søjlerne er gjort bredere, med mindre luft imellem.

## 0.64.0

- "Energi i dag" på forsiden vises nu som søjler ligesom elprisgrafen: for hver time står solceller, forbrug, elnet og batteri side om side med gennemsnitseffekten i timen (det samme som kWh i timen). Salg til nettet og afladning går nedad fra nullinjen. Hold musen over en time for at se alle tal.

## 0.63.0

- "Energi i dag" på forsiden viser nu kun i dag, og kortet er gjort tilsvarende smallere. Timerne står stadig under de samme timer som i elprisgrafen ovenfor.
- Elprisgrafen: forklaringen "I morgen (nedtonet)" er fjernet, så morgendagens priser altid vises og ikke kan skjules.
- Elprisgrafen: bjælken "Afladning: Husbatteri" (målt afladning) er erstattet af "Afladeplan: Husbatteri". Når "Hold batteriet i billige timer" er slået til på Hus batteri-siden, viser en blå bjælke i bunden af søjlerne de timer, hvor planen lader batteriet aflade – altså timer, der hverken er på hold eller bruges til netopladning. Bjælken har fået en tydeligere blå farve med lys kant.

## 0.62.0

- Elprisgrafen på forsiden viser nu, hvornår husbatteriet har afladet i dag: en turkis bjælke i bunden af søjlerne, på samme måde som ladeplanen. Det er den målte afladning fra batteriets effekt-sensor (mindst 100 W i gennemsnit over 5 minutter); hold musen over bjælken for tidsrum og kWh. Kan skjules med "Afladning: Husbatteri" i forklaringen.
- Elprisgrafen står nu over "Energi i dag"-grafen på forsiden.
- Forklaringerne til begge grafer på forsiden står nu som en liste til højre for grafen i stedet for under den. På smalle skærme står de fortsat under grafen.

## 0.61.1

- Rettet: husbatteriets andel fra sol kunne blive alt for høj (og gennemsnitsprisen for lav). Inverterens net- og batterisensor opdateres ikke samtidig, så elnettet kunne i et par sekunder vise 0 W, mens batteriet allerede ladede fra nettet – den energi blev regnet som sol. Nu kan solandelen højst være det, solcellerne producerer i øjeblikket. Det gælder også elbiler. Det allerede gemte tal retter sig, når batteriet næste gang når 10 %, eller når du nulstiller prisen.
- Rettet: netopladning af husbatteriet kunne starte og stoppe hvert minut, når SoC svingede mellem fx 89 og 90 % omkring mål-SoC eller maks. SoC. En stoppet netopladning starter nu først igen, når SoC er 2 % under grænsen; en igangværende opladning fortsætter helt op til grænsen.

## 0.61.0

- Historik-siden: hver elbil-kommando gemmer nu tallene bag beslutningen sammen med årsagen, fx "Prisen er under prisgrænsen – pris nu 2,50 kr er ikke over bilens prisgrænse 2,50 kr · SoC 59 % → mål 70 % · ladestrøm 16 A". For sol-opladning står overskud, solproduktion og husbatteri; for et stop fx tilsluttet-sensorens værdi. Klik på en linje for at se årsagen punkt for punkt.
- Ladeperioder har fået kolonnen Årsag, der viser, hvad der startede perioden – også for elbiler. Hold musen over for hele teksten, eller klik på linjen.

## 0.60.4

- Rettet: når mange sensorer skiftede på én gang (fx når laderen kortvarigt var utilgængelig), kunne flere vurderinger køre samtidig og sende den samme start- eller stop-kommando flere gange inden for få sekunder. Nu kører kun én vurdering ad gangen.
- En kommando til en lader eller inverter, der ikke svarer inden for 30 sekunder, regnes nu som fejlet i stedet for at vente for evigt.

## 0.60.3

- Elprisgrafen: aksen starter ikke længere ved 0, men følger dagens laveste og højeste pris, så udsvingene ses tydeligt. Ved negative priser er 0 stadig med på aksen.
- Energi i dag: aksen følger kurverne tættere, så de fylder mere af højden.
- Forsiden: graferne har fået mere lodret plads. Kortene om graferne og tabellerne Billigste/Dyreste timer er strammet op, linjen "Lodret streg = nu …" er flyttet ind i "i"-teksten, og teksten under Dyreste timer vises kun på smalle skærme (den står også i "i"-teksten).

## 0.60.2

- Forsiden: graferne Energi i dag og Elpris er nu lige brede, så timerne står samme sted. Før blev elprisgrafen tegnet smallere, når dens forklaring fyldte to linjer.
- Energi i dag: enheden kW står ikke længere oven i det øverste tal på aksen.

## 0.60.1

- Alle sider: "i"-ikonet med forklaringen står nu i kortets øverste højre hjørne i stedet for lige efter overskriften.

## 0.60.0

- Forsiden: ny graf "Energi i dag" over elprisgrafen. Den viser solcelleproduktion, forbrug, elnet og husbatteri i dag som gennemsnit pr. 5 minutter fra sensorernes historik, på samme tidsakse som elprisgrafen. Elnet over nul = køb, under nul = salg; batteri over nul = lader, under nul = aflader. Hold musen over grafen for at se alle værdier på det tidspunkt. Uden husforbrugs-sensor beregnes forbruget som sol + net − batteri.
- Forsiden: forklaringerne under begge grafer kan nu klikkes for at skjule eller vise den enkelte kurve eller farve (fx Dyr, I morgen, en bils ladeplan eller dagens gennemsnit). Valget huskes i browseren.

## 0.59.1

- Forsiden: kolonnen til højre (Kapaciteter, Status, Solprognose og Elnet – købt og solgt) slutter nu altid i samme højde som Dyreste timer. Er der for meget indhold, gøres kolonnen en smule mindre, så den passer, i stedet for at gå længere ned.

## 0.59.0

- Forsiden: ny sektion "Elnet – købt og solgt" under Solprognose. Den viser, hvad der er købt fra og solgt til elnettet i dag og denne måned – i kr og kWh – samt netto. Købt strøm regnes med elprisen i den time, den blev købt.
- Solceller-fanen, Indstillinger: nye felter "Salgspris" (sensor) og "Fast salgspris (kr/kWh)", som bruges til at regne den solgte strøm om til kr. Uden dem vises solgt strøm kun i kWh.
- Tallene måles fra det tidspunkt, opdateringen er installeret, så den første måned er ikke komplet.

## 0.58.5

- Forsiden: Billigste timer og Dyreste timer viser nu de fire billigste og fire dyreste timer i stedet for fem.

## 0.58.4

- Historik-siden: linjerne under Ladeperioder og Sendte kommandoer fremhæves, når musen holdes over dem.
- Historik-siden: et klik på en ladeperiode eller en sendt kommando åbner et vindue med alle oplysninger om linjen: tidspunkter, varighed, energi fordelt på net og sol, gennemsnitlig effekt, ladestand, pris, besparelse og årsagen punkt for punkt.
- Elbiler-siden: Effektivitet står nu på hver bils eget kort efter Batteri og Ladeeffekt i stedet for i et særskilt kort øverst, da den måles pr. bil.

## 0.58.3

- Forsiden: husbatteriet og hver elbil under Kapaciteter kan nu klikkes, så Home Assistants graf over batteriets ladestand åbner.
- Forsiden: rækkerne under Status (Solceller, Elnet, Hus batteri og Elbiler) kan også klikkes og åbner historikken for den sensor, rækken viser. Elbiler-rækken åbner den bil, der lader – ellers den første.

## 0.58.2

- Husbatteri: gennemsnitsprisen nulstilles, når batteriet er nede på 10 % (eller på Reserve-SoC, hvis den er sat højere). Næste opladning bestemmer så prisen alene. Indtil da vises "Gns. pris kendes efter næste opladning", og reglen Min. prisforskel ved afladning holder ikke batteriet tilbage.

## 0.58.1

- Elbiler-siden: ladeeffektiviteten vises nu i sit eget kort "Effektivitet" øverst på siden – ét pr. bil – ligesom på Hus batteri-siden, med bilens gennemsnitspris og knapperne Nulstil måling og Nulstil pris. Linjen på bilens kort er fjernet.

## 0.58.0

- Elbiler: hver bils kort viser nu ladeeffektiviteten – hvor meget af strømmen fra laderen, der ender i bilens batteri, og hvor meget der er tab. Kræver en ladeeffekt-sensor på bilen. Tallet vises efter 10 kWh målt opladning og kan nulstilles på kortet. Opladning andre steder end hjemme tælles ikke med.

## 0.57.2

- Husbatteri: når netopladning starter eller stopper, står tallene bag beslutningen nu i årsagen under Sendte kommandoer: hvilken regel der valgte timen (prisforskel eller mål-SoC), prisforskellen, ladestand, pris, solprognose og hvor langt priserne er kendt. Samme tekst vises, når musen holdes over en husbatteri-ladeperiode under Ladeperioder.
- Elbiler: når tilsluttet-sensoren ikke har nogen værdi (fx lige efter en genstart af Home Assistant, eller mens bilen sover), huskes sensorens sidste rigtige værdi. Var bilen ikke tilsluttet sidst, sendes der ingen start-kommando, og fejlen "Elbil-kommando fejlede" kommer ikke længere efter en genstart.
- Har sensoren aldrig haft en værdi, ventes der med at starte, til den viser, at bilen er tilsluttet (status "Tilslutning ukendt"). En opladning, der allerede er i gang, fortsætter som før.

## 0.57.1

- Elbiler-siden: Batteri og Ladeeffekt på hver bils kort kan nu klikkes, så Home Assistants historik for bilens SoC-sensor og ladeeffekt-sensor åbner.

## 0.57.0

- Solceller-siden: kortene Produktion lige nu, Produceret i dag, Prognose, Solen og Produktion i dag kan nu klikkes, så Home Assistants historik for den bagvedliggende sensor åbner. Det samme gælder rækkerne i Anlæg-tabellen (produceret, importeret og eksporteret i dag og denne måned).

## 0.56.0

- Elbiler: tilsluttet-sensoren kan nu også være en status-sensor fra laderen eller bilen (fx `disconnected` / `awaiting_start` / `charging`) og ikke kun en `binary_sensor`. Når bilen ikke er tilsluttet, sendes der ingen start-kommando, så fejlen "Start fejlede … prøver igen om et minut" ikke gentages hvert minut.
- Nyt valgfrit felt "Værdier for ikke tilsluttet", hvis din sensor bruger andre ord end de kendte (`off`, `disconnected`, `unplugged`, `not_connected`, `available` m.fl.).
- Felterne findes under bilens indstillinger (tandhjulet) på Elbiler-siden.

## 0.55.2

- Hus batteri-siden: feltet "Prisforskel" hedder nu "Min. prisforskel ved netopladning", så det er tydeligt, at det styrer indkøb af strøm, mens "Min. prisforskel ved afladning" styrer afladning. Selve reglen er uændret.

## 0.55.1

- Hus batteri-siden: kortene øverst står nu i rækkefølgen Batteri, Batteri procent (før "Hus batteri"), Effektivitet og Modus lige nu. Effektivitet er blevet et lille kort i rækken i stedet for et stort kort nedenunder.
- Kortet Energiflow er fjernet; de samme tal ses på forsiden.

## 0.55.0

- Gennemsnitspris for strømmen på batterierne: under Kapaciteter på forsiden vises nu "Gns. pris" pr. kWh for husbatteriet, hver elbil og samlet, og hvor stor en del der kom fra solen. Strøm fra nettet tæller med prisen i den time, den blev ladet. Solstrøm tæller som 0 kr, eller den værdi du skriver i "Værdi af egen solstrøm" under Indstillinger på Solceller-fanen. Lader bilen fra husbatteriet, tæller den strøm med husbatteriets gennemsnitspris. Prisen kendes først efter næste opladning, og opladning andre steder end hjemme ændrer den ikke.
- Ny regel på Hus batteri-siden: "Min. prisforskel ved afladning". Batteriet aflader kun, når strømprisen lige nu er mindst så meget over batteriets gennemsnitspris; ellers holdes det. Tom = slået fra (standard). Kræver hold-kommandoer.
- Nyt kort "Effektivitet" på Hus batteri-siden: målt virkningsgrad og tab ved opladning, ved afladning og samlet. Bygger på sensorerne "Ladet i dag" og "Afladet i dag", ellers på effekt-sensoren, og på batteristørrelsen. Tallene vises, når der er målt mindst 3 kWh i hver retning, og kan nulstilles.
- Under elbilernes batterier står der ikke længere "mål x %". Målet vises som en rød streg i batteriet.
- Teksten nederst i kortene øverst på forsiden er rykket lidt ned, så den ikke står helt op ad viseren og skalaen.
- Elnet-kortets skala hedder nu kun "Køb" og "Salg", så teksten ikke rammer kWh-tallene nedenunder.

## 0.54.2

- Tallet på kortene Forbrug og Batteri vises nu i temaets almindelige tekstfarve (hvid i mørkt tema) i stedet for blå, grøn eller rød. Viseren beholder sine farver.
- Prikken for enden af viseren er fjernet på kortene Solceller, Forbrug, Elnet og Batteri.

## 0.54.1

- Skillelinjen mellem "Samlet kapacitet" og "Hus batteri" på forsiden er flyttet op under overskriften "Kapaciteter". Alle øvrige sektions-overskrifter har fået samme linje under sig.

## 0.54.0

- Forsiden: kortet "Solceller lige nu" hedder nu "Solceller", og "Batteri effekt" hedder "Batteri" (også på Hus batteri-siden).
- Forbrug viser nu kWh i dag: solproduktion + køb − salg, korrigeret for husbatteriet, når dets energi-sensorer er valgt. Kræver import-sensoren i dag fra Solceller-fanen.
- Elnet viser kWh købt og solgt i dag fra import- og eksport-sensorerne på Solceller-fanen.
- Batteri viser kWh ladet og afladet i dag. Vælg de to nye sensorer "Ladet i dag (kWh)" og "Afladet i dag (kWh)" under Indstillinger på Hus batteri-siden.
- Mangler sensorerne, viser kortene samme tekst som før.

## 0.53.0

- Kortene øverst på forsiden kan nu klikkes: Solceller lige nu, Forbrug, Elnet og Batteri effekt åbner Home Assistants historik-vindue for den sensor, kortet viser. Selvforsyning åbner historikken for import-sensoren og Egenforbrug for eksport-sensoren. Det samme gælder kortene Hus batteri og Batteri effekt på Hus batteri-siden.
- Solprognosen på forsiden er flyttet til sin egen sektion under Status, med en række for i dag og en for i morgen. Rækkerne kan også klikkes for at se historik.
- Et kort kan kun klikkes, når der er valgt en sensor til det. Kortene kan også åbnes med tastaturet (Tab og Enter).

## 0.52.0

- Forsiden: Status viser nu også solprognosen – forventet produktion i dag (og hvor meget der er tilbage af dagens prognose) samt i morgen. Tallene kommer fra prognose-sensorerne valgt på fanen Solceller, fx Solcast eller Forecast.Solar.

## 0.51.0

- Husbatteriet aflader nu som udgangspunkt altid, når huset har brug for strømmen: planen sætter det ikke længere på hold i billige timer. Netopladning i de billigste timer virker som før. Ændringen gælder også eksisterende opsætninger.
- Ny kontakt på Hus batteri-siden: "Hold batteriet i billige timer" (standard fra) giver den tidligere opførsel tilbage, hvor strømmen gemmes til dyrere timer senere.
- Reglen "Hold husbatteriet, mens bilen lader fra nettet" og knappen "Hold nu" er uændrede.

## 0.50.0

- En genstart af Home Assistant afbryder ikke længere en opladning. Lige efter en genstart har sensorer fra andre integrationer (elpris, ladestand, elnet, solceller) endnu ingen værdi, og før blev opladningen stoppet og startet igen. Nu ventes der med at beslutte noget og sende kommandoer, til alle sensorer har en værdi – dog højst 3 minutter.
- Bilens og husbatteriets status huskes over en genstart, så en sammenhængende ladeblok køres færdig i stedet for at blive flyttet.
- Heatmappets forgangne time huskes også over en genstart.

## 0.49.1

- En elbil på 98 % eller derover regnes nu som fuld: der planlægges og vises ingen opladning, og bilen startes ikke fra plan, sol-overskud eller prisgrænse, uanset mål-SoC. En opladning, der allerede er i gang, kører færdig til målet, og "Lad nu" virker stadig op til 100 %.

## 0.49.0

- Nyt kort på forsiden: "Egenforbrug" viser, hvor stor en del af dagens solproduktion du selv har brugt (hus, husbatteri og elbiler) i stedet for at sælge den: (solproduktion − eksport) / solproduktion. Kræver eksport-sensoren i dag under Indstillinger på Solceller-fanen.
- Kortene "Hus batteri" og "Elbiler" er fjernet fra forsidens øverste række, da ladestanden allerede vises under Kapaciteter i højre side.
- "Billigste timer fremover" og "Dyreste timer fremover" hedder nu "Billigste timer" og "Dyreste timer", og begge viser fem timer.

## 0.48.1

- Elpris-grafen på forsiden viser nu også husbatteriets planlagte opladning fra nettet som lilla bjælker i bunden, ligesom elbilernes ladeplan, med "Ladeplan: Husbatteri" i forklaringen under grafen.

## 0.48.0

- "Regler for opladning" er gjort meget enklere. Kortet viser nu kun de daglige valg: hvem der får solstrømmen først (to knapper: Elbil eller Husbatteri) og indtil hvilken ladestand, en kort forklaring i almindeligt sprog, hovedsikringen og de to kontakter for hold af husbatteriet og notifikationer.
- Al finjustering af solopladningen (start- og stopgrænser, EV buffer, justering af ladestrøm, hvordan sol-overskuddet beregnes og den detaljerede forklaring) ligger under "Avanceret", som er foldet sammen som standard. Ingen indstillinger er fjernet.
- Felterne er skrevet som korte sætninger, fx "Start sol-ladning ved over … W i … min", i stedet for en række separate felter med overskrifter.
- Valget "Ved fuld sikring først til" (Elbil eller Husbatteri) vises igen, når en hovedsikring er angivet. Reglen fandtes i forvejen, men kunne ikke ændres i panelet.

## 0.47.0

- Opsætning: det fremgår nu, hvilke felter der er påkrævede, og hvilke der er valgfri. Påkrævede felter har en * og hjælpeteksten "Påkrævet", og valgfri felter er mærket "(valgfri)" med hjælpeteksten "Valgfri". Det gælder både ved tilføjelse af tjenesten og under Konfigurer.
- Opsætning: elpris-feltet hedder nu "Elpris-sensor - EnergiDataService anbefales".
- Ny demo-tilstand: når tjenesten tilføjes, kan du vælge "Prøv med demodata" i stedet for dine egne sensorer. Så kører panelet på simulerede elpriser, solceller, et husbatteri og en elbil, så du kan se, hvordan det hele ser ud. Der læses og styres ingen rigtige enheder, og demodata gemmes adskilt fra dine rigtige biler, regler og historik. Panelet viser mærkatet "Demo" øverst. Slet tjenesten, og tilføj den igen for at bruge dine egne sensorer.
- Forsiden (16:9): "Kapaciteter" står nu i øverste højre hjørne med "Status" lige under. De syv målere, elprisen og billigste/dyreste timer ligger til venstre for dem.

## 0.46.0

- "Regler for opladning" er nu en fælles, lodret sektion til højre for de øvrige bokse på fanerne Elbiler og Hus batteri, og den vises nu også på Solceller-fanen. På smalle skærme (under ca. 1100 px) lægger den sig under de øvrige bokse som før. De tre faner udnytter samtidig mere af skærmens bredde.
- Forsiden er tilpasset et 16:9-skærmbillede: de syv målere står i én række øverst, elprisen med billigste og dyreste timer til venstre, og Kapaciteter og Status til højre. Hele forsiden skaleres, så den fylder skærmen uden at skulle rulles, uanset opløsning.
- På smalle eller højkant-skærme (fx telefoner) bruger forsiden det hidtidige layout, hvor boksene står under hinanden. Skal forsiden skaleres til under 60 %, stopper skaleringen, og siden kan rulles.
- Graferne tilpasser nu bredden med det samme, når man skifter fane.

## 0.45.0

- Heatmappet for opladning på bilens kort og husbatteriets Plan har nu altid 24 felter, ét pr. time: den forgangne time, den aktuelle time (med kant) og de næste 22 timer – altså 1 time tilbage og 23 timer frem.
- Det første felt viser, hvad der faktisk skete i den forgangne time: om bilen ladede, og hvilken modus husbatteriet var i. Det huskes, så længe Home Assistant kører; lige efter en genstart er feltet tomt (stiplet), indtil der er gået en time.
- Er elprisen i kvarter, samles de fire kvarter til ét timefelt: feltet vises som ladning, hvis mindst ét kvarter i timen er planlagt. Timer uden plan vises som et tomt, stiplet felt.

## 0.44.0

- Elbiler: Ugeplanen er nu foldet sammen som standard og viser kun rækken "Alle dage" og dagens række. Knappen "Vis hele ugen" folder alle syv dage ud.
- Elbiler: knappen "Rediger" er fjernet. Navn, batterikapacitet og faser ændres nu direkte på bilens kort under Smart opladning, sammen med prisgrænse og ladestrøm, og gemmes med det samme.
- Elbiler: "Slet" er flyttet til Indstillinger (tandhjulet øverst på fanen), hvor hver bil har knappen "Slet bil".
- Elbiler: "Lad nu" står nu øverst til højre på bilens kort, lige efter status-mærkatet.

## 0.43.1

- Husbatteriets og elbilernes ladestand viser nu altid den sidst målte værdi. Er SoC-sensoren utilgængelig eller uden værdi (fx når bilen sover, eller lige efter en genstart af Home Assistant), vises den seneste måling i stedet for "–" på Forsiden, Elbiler, Hus batteri og i Kapaciteter. Værdien huskes også hen over en genstart.
- Det gælder kun visningen: planlægning og styring bruger stadig kun en aktuel måling, så der startes ikke opladning ud fra en gammel ladestand.

## 0.43.0

- Nyt valg "Sammenhængende opladning" på hver elbil og "Sammenhængende netopladning" på husbatteriet. Slået til lægges netopladningen i én sammenhængende blok af timer (den billigste blok, der er lang nok) i stedet for i de billigste enkelttimer, så lader og inverter kun startes én gang. Valget sættes for hver bil og for husbatteriet for sig og er slået fra som standard.
- En blok, der er gået i gang, køres færdig og flyttes ikke, selvom et andet tidsrum bliver billigere, efterhånden som behovet falder.
- Elbil: findes der ingen sammenhængende blok, der er lang nok inden deadline, bruges de billigste enkelttimer alligevel, så bilen når så tæt på målet som muligt. Husbatteri: er der ikke en lang nok blok af timer, hvor netopladning kan betale sig, bruges den længste.

## 0.42.0

- Ny knap "Indstillinger" (tandhjul) øverst til højre på fanerne Solceller, Elbiler og Hus batteri. Den åbner et vindue, hvor alle fanens sensorer og kommando-entiteter vælges samlet og på samme måde på alle tre faner.
- Solceller: solcelle-sensorerne (produktion nu, i dag, denne måned, prognose i dag/i morgen og installeret effekt) kan nu vælges direkte i panelet sammen med import/eksport-sensorerne. De kan stadig også ændres under Enheder og tjenester → Konfigurer.
- Elbiler: hver bils SoC-, tilsluttet- og ladeeffekt-sensor, start/stop-kommandoer og laderens strøm-entitet samt net- og husforbrugs-sensoren til sol-overskud ligger nu under Indstillinger. "Rediger" på bilen har kun navn, kapacitet, faser, ladestrøm og kilde tilbage.
- Hus batteri: batteriets sensorer og lad/hold-kommandoer ligger nu under Indstillinger. "Rediger" har kun kapacitet og effekter tilbage.
- De små "Vælg sensorer"-knapper på Anlæg-kortet og i Regler for opladning er fjernet. Når en ny bil eller et nyt husbatteri oprettes, udfyldes sensorerne stadig i opret-formularen.

## 0.41.9

- Prisgrafen på forsiden viser nu elbilernes planlagte ladetimer (bjælkerne i bunden og "Ladeplan" i forklaringen), også når Smart opladning er slået fra. Planen beregnes stadig, der sendes blot ingen kommandoer.

## 0.41.8

- Kapaciteter: elbilerne viser nu også mål-SoC (dagens mål fra ugeplanen) som en ekstra linje, fx "mål 80 % (60,0 kWh)", og som en stiplet streg i det lille batteri.

## 0.41.7

- Kapaciteter: elbiler vises nu også, når Smart opladning er slået fra. Før blev bilen udeladt, så kortet kun viste husbatteriet.

## 0.41.6

- Kapaciteter: batteri-ikonerne er gjort enklere og mere moderne: tynd kontur, afrundet fyld i ladestandens farve og procenten som tekst til højre for batteriet i stedet for inde i det.

## 0.41.5

- Prisgrafen: ladeperiodernes piller står nu i samme højde som elprisen over grafen. Ville de ramme hinanden, flyttes ladeperiodens pille til siden, så de står side om side; prisen bliver, hvor den er.

## 0.41.4

- Kapaciteter: procent-mærkerne er erstattet af små batteri-ikoner, der fyldes efter ladestanden (rød ved eller under 20 %, orange ved eller under 40 %, ellers grøn), ligesom batteriet på Hus batteri-kortet.

## 0.41.3

- Forsiden: måler-kortene (Solceller lige nu, Forbrug, Elnet, Batteri effekt, Hus batteri, Elbiler, Selvforsyning) er kvadratiske igen og har samme bredde som før Kapaciteter-kortet kom til. Kapaciteter og Status står nu under hinanden i kolonnen til højre.
- Prisgrafen: ladeperiodens navn og tidsrum vises nu som en farvet pille øverst i perioden, på samme måde som elprisen på nu-stregen.

## 0.41.2

- Kapaciteter: Hus batteri står nu altid over elbilerne, og procent-mærkerne har samme bredde uanset antal cifre.

## 0.41.1

- Kapaciteter: "Samlet kapacitet" står nu øverst, derefter hver elbil og husbatteriet. Hver række viser "lagret af kapacitet kWh" (fx 30 af 65 kWh) og ladestanden i procent som mærke (rød ved eller under 20 %, orange ved eller under 40 %, ellers grøn).

## 0.41.0

- Forsiden: nyt kort "Kapaciteter" til venstre for Status. Det viser de lagringskapaciteter, du ejer: husbatteriet og hver elbil (med Smart opladning slået til) med batteristørrelse i kWh og hvor meget der er lagret lige nu ud fra ladestanden, samt en sum. Status-kortet er gjort smallere. På brede skærme (over 1500 px) står de to kort side om side til højre for målerne, på mellemstore skærme under hinanden, og på smalle skærme under målerne.

## 0.40.0

- Kommandoer: for en switch/input_boolean kan værdifeltet nu være "on" eller "off" (også "tænd"/"sluk"), som bestemmer, om den tændes eller slukkes. Det er nødvendigt, når hold-kommandoen er en switch, der *tillader* afladning: start = switch / "off" (afladning fra), stop = switch / "on" (afladning til). Uden værdi virker det som før: tændes ved start, slukkes ved stop på samme switch.
- Infoboksen for "Kommandoer: hold batteriet" forklarer nu, at start skal slå afladningen fra og stop slå den til igen, med et eksempel.

## 0.39.4

- Husbatteriet: står tilstanden på "Normal", men batteriet aflader ikke, selvom huset køber mere end 250 W fra nettet og batteriet er mere end 5 % over reserven (afladning slået fra på inverteren), gensendes "hold: stop" efter 2 minutter og derefter hvert 5. minut, så afladningen genaktiveres. Samme princip som gensendelsen af hold i 0.38.1. Kræver batteriets effekt-sensor og en net-sensor.
- Når Smart styring slås til eller Manuel ændres, sendes kommandoerne igen første gang, da inverterens tilstand ikke er kendt efter en periode uden styring.
- "Modus lige nu" og Status-cardet viser uoverensstemmelsen, fx "Batteriet aflader ikke, selvom huset køber 1.200 W fra nettet – kommandoen gensendes", i stedet for den generelle tekst.

## 0.39.3

- Forsiden: de små kort viser nu deres to tekster under hinanden i stedet for adskilt af "·": Forbrug (husforbrug / elbil), Hus batteri (kWh / reserve), Elbiler (mål / status, både med én og flere biler) og Selvforsyning (i dag / lige nu). Selvforsynings-kortets forklaring (egen strøm / fra nettet) er flyttet op i hjørnerne, så den ikke længere ligger oven i teksten.

## 0.39.2

- Prisgrafen på forsiden: husbatteriets ladeperiode er nu lilla i stedet for orange. Bil nr. 2 bruger derfor orange i stedet for lilla.

## 0.39.1

- Prisgrafen på forsiden: søjler, der ligger inde i en ladeperiode, viser nu også prisen og tidsrummet, når man holder musen over dem. Ladeperiode-feltet fangede før musen. Ladeperioden (bil eller husbatteri, start og forventet slut) står nu som en ekstra linje i samme tooltip.

## 0.39.0

- Prisgrafen på forsiden: ladeperioderne har nu hver deres farve. Hver bil tegnes i samme farve som sine planlagte ladetimer (blå, lilla, turkis …), og husbatteriet er orange. Feltet, kantstregerne, teksten og forklaringen under grafen bruger farven, så man kan se, hvornår bil og husbatteri lader.
- Selvforsyning (forsiden og Solceller-fanen) viser nu dagens resultat i stedet for øjebliksværdien: andelen af dagens forbrug, der er dækket af egen strøm, beregnet fra solcelle-energi i dag samt import og eksport i dag. Andelen lige nu står som tekst under diagrammet.

## 0.38.3

- Husbatteriets status (Status-cardet på forsiden og Hus batteri-fanen) forklarer nu, hvorfor batteriet ikke holdes, når en elbil lader fra nettet og reglen "Hold husbatteri ved net-ladning" er slået til: Smart styring er slået fra, Manuel står ikke på Auto, SoC eller priser mangler, eller der er ingen hold-kommando.

## 0.38.2

- Hold gensendes først, når husbatteriet aflader mere end 250 W (før 100 W). Aflader batteriet mindre end det, sendes der ikke noget.

## 0.38.1

- Husbatteriet: er tilstanden "hold", men batteriet aflader alligevel (fx fordi afladning er slået til igen manuelt på inverteren), gensendes hold-kommandoen efter 2 minutter og derefter hvert 5. minut, så længe batteriet aflader mere end 100 W. Kræver batteriets effekt-sensor. Sendte kommandoer viser årsagen "Hold gensendes – batteriet aflader stadig … W".

## 0.38.0

- "Lad nu" respekterer nu "Husbatteri må lade bilen over øvre grænse". Er den slået til, og husbatteriet (som nr. 1) er over "Prioriter 1. indtil", holdes batteriet ikke under Lad nu, så det må lade bilen. Er batteriet lig med eller under grænsen, sendes hold-kommandoen ("Kommandoer: hold batteriet"), så det ikke aflader. Husbatteriets status viser "Lad nu: batteriet er over øvre grænse og må lade bilen (regel)", og Sendte kommandoer viser samme årsag.

## 0.37.2

- Genstart under "Lad nu": hvis laderens "tilsluttet"-sensor er `unavailable` lige efter genstarten (integrationen er ikke indlæst endnu), blev bilen tolket som frakoblet, Lad nu blev nulstillet, og der blev sendt stop og derefter nye start-kommandoer. Nu betyder en utilgængelig sensor "ukendt", og Lad nu fortsætter uændret.
- Start sendes aldrig, når ladeeffekt-sensoren viser, at bilen allerede lader (uanset om det er efter en genstart, en manuel start på laderen eller Lad nu). Opladningen overtages i stedet, og kun ladestrømmen styres. Det fjerner gentagne "authorize_charge failed"-fejl fra Zaptec.

## 0.37.1

- "Lad nu", mens bilen allerede lader (fx fra sol): start-kommandoen sendes ikke igen, når ladeeffekt-sensoren viser, at bilen faktisk lader. Det fjerner fejlen "Running command 'authorize_charge' failed" fra Zaptec, som afviser en ny authorize under opladning. Ladestrømmen sættes stadig op til maks.
- Infoboksen for "Hold husbatteri ved net-ladning" forklarer nu, at den også gælder Lad nu, og at "Husbatteri må lade bilen over øvre grænse" kun gælder solopladning.

## 0.37.0

- En genstart af Home Assistant (fx ved opdatering) afbryder ikke længere opladningen. Integrationen husker nu, hvilke biler den var i gang med at lade (og med hvilken ladestrøm) samt husbatteriets tilstand, og fortsætter efter genstarten uden at sende stop og start igen. Reglerne gælder stadig: er der fx ikke længere sol nok, stoppes der som normalt.

## 0.36.0

- Regler for opladning: Sol-ladning har nu separate start- og stopregler. "Sol-ladning: start" har de hidtidige felter (sol ≥ W i mindst X min). "Sol-ladning: stop" har de samme felter for stop: bilen stopper, når produktionen har været under grænsen (tom = samme som start) i det valgte antal minutter, eller overskuddet har manglet lige så længe.
- Eksisterende opsætninger får samme stopvindue som startvinduet, så intet ændrer sig, før du justerer det.
- Den blå cirkel er væk overalt: mærkaterne "Hold" og "i gang" (Historik > Ladeperioder) blev fejlagtigt tegnet som (i)-ikonets cirkel. De vises nu som blå bokse, og alle mærkater er kantede bokse i stedet for ovaler.

## 0.35.0

- Historik, Sendte kommandoer: ny kolonne "Årsag" viser, hvorfor hver kommando blev sendt, fx "Sol-overskud 2.300 W", "Planlagt billig time", "Mål-SoC nået", "Lad nu (manuelt)" eller "Prisen er under dagens gennemsnit, og senere timer er dyrere". Hold musen over for hele teksten.

## 0.34.1

- Selvforsyning vises nu som et lagkagediagram (grøn = egen strøm, rød = fra nettet) med procenten i midten, i stedet for en måler.
- Samme kort vises nu også øverst på Solceller-fanen.

## 0.34.0

- Forsiden: nyt kort "Selvforsyning" efter batteri-kortene. Måleren viser, hvor stor en del af husets forbrug lige nu, der dækkes af egen strøm (solceller og husbatteri) frem for køb fra nettet. Under står dagens andel, når import og eksport i dag er valgt på Solceller-fanen.
- Forbrug-måleren bruger nu også husforbrugs-sensoren fra Regler for opladning, hvis husbatteriet ikke har sin egen.

## 0.33.4

- Regler for opladning: felterne er nu lige så brede som deres overskrift. Er indholdet i en dropdown bredere end overskriften, er det indholdet, der bestemmer bredden.

## 0.33.3

- Hus batteri-fanen (Indstillinger) og bilkortene: inputfelterne er nu lige så brede som deres overskrift, så overskrifterne ikke længere overlapper hinanden.

## 0.33.2

- Mere luft før og efter skydeknapperne "Smart styring" (Hus batteri) og "Smart opladning" (Elbiler).

## 0.33.1

- Forsiden, prisgrafen: når musen holdes over en søjle, vises prisen på første linje og tidsrummet (fx "I dag 14:00 – 15:00") på næste linje i en boks ved musen, i stedet for browserens langsomme standard-tooltip.

## 0.33.0

- Elbiler-fanen: hvert bilkort har nu en måler "Ladeeffekt" ved siden af batteriet. Den viser bilens faktiske ladeeffekt fra ladeeffekt-sensoren (W, valgfri, vælges under Rediger) på en skala op til maks. ladestrøm × 230 V × faser.

## 0.32.6

- Hus batteri-fanen, Indstillinger: "Smart styring" er nu en skydeknap på sin egen linje øverst, med felterne nedenunder.
- Elbiler-fanen: "Smart opladning" på hvert bilkort er ligeledes en skydeknap på sin egen linje.
- Regler for opladning: infoboksen for "EV buffer (%)" fortæller nu, at 0 slår bufferen fra.

## 0.32.5

- Elbiler-fanen: hvert bilkort viser nu bilens batteri som det samme batteri-ikon som på forsiden (fyldt efter ladestand, mål som stiplet streg, lyn ved opladning) i stedet for tal og bjælke.

## 0.32.4

- Alle (i)-infobokse viser nu én sætning pr. linje, så de er lettere at læse.

## 0.32.3

- Hus batteri-fanen: kortet "Batteri" med bjælken er erstattet af de samme kort "Hus batteri" (batteri-ikon) og "Batteri effekt" (måler) som på forsiden.

## 0.32.2

- Forsiden, Status-kortet: mærkaterne viser igen den fulde status (fx "Venter på sol", "Venter på solproduktion", "Hold"), nu i en blå boks i stedet for gul. Ingen "Afventer…" og ingen tooltips på mærkaterne.
- Begrundelsen (fx "Solproduktion 0 W – kræver 1.500 W i 2 min") står som en ekstra linje under hver bil og under Hus batteri.

## 0.32.1

- Forsiden, Status-kortet: Solceller, Elbiler og Hus batteri viser nu det blå mærkat "Afventer…", når de venter. Hold musen over mærkatet for at se den fulde besked om, hvad der ventes på.
- Baren med beskeder under fanerne er fjernet, da det samme nu ses i Status-kortet.

## 0.32.0

- Forsiden, Status-kortet: Elnet kan nu vise "Eksport aktiveret" eller "Eksport deaktiveret". Peg på en tænd/sluk-entitet (fx inverterens feed-in-kontakt eller en input_boolean) under "Vælg sensorer" på Anlæg-kortet på Solceller-fanen. Uden entitet vises Import/Eksport som før.

## 0.31.2

- Forsiden, prisgrafen: timetallet står nu under hver søjle (på smalle skærme hver 2. eller 3. time, så tallene ikke overlapper).
- Forsiden, Status-kortet: Solceller viser "Venter på sol" i stedet for "Venter".

## 0.31.1

- Solceller, Anlæg-kortet: tallene er delt i "I dag" (produceret, importeret, eksporteret) og "Denne måned" (produceret, importeret, eksporteret).
- "Vælg sensorer" har nu fire felter: import og eksport i dag samt import og eksport denne måned.

## 0.31.0

- Solceller, Anlæg-kortet: nye rækker "Importeret fra nettet" og "Eksporteret til nettet". Tryk "Vælg sensorer" på kortet for at pege på de to energi-sensorer (kWh), fx dagens eller samlede tal fra elmåleren.

## 0.30.11

- Forsiden, Status-kortet: de to oplysninger under hver status står nu på hver sin linje i stedet for adskilt af en prik. Under Elbiler står hver bil på sin egen linje.

## 0.30.10

- Forsiden, Status-kortet: rækkefølgen er nu Solceller, Elnet, Hus batteri, Elbiler.

## 0.30.9

- Forsiden, Status-kortet: rækken "Prisdata" er fjernet. Manglende priser ses alligevel i prisgrafen.

## 0.30.8

- Forsiden, Status-kortet: Solceller viser nu det gule mærkat "Venter" i stedet for "Inaktiv", når der ikke produceres.

## 0.30.7

- Regler for opladning: forklaringsboksen har fået overskriften "Forklaring på nuværende indstillinger".

## 0.30.6

- Regler for opladning: "Prioriter indtil (%)" hedder nu "Prioriter 1. indtil (%)".
- Mere luft før hver overskrift (Prioritering, Sol-ladning, Elnet) og mindre afstand fra overskrift til felterne under.
- Forklaringsboksen viser nu én sætning pr. linje.

## 0.30.5

- Solceller, "Sådan bruges solstrømmen": den blå cirkel er erstattet af et mellemstort "1." og "2." foran hver række.

## 0.30.4

- Solceller, Anlæg-kortet: rækkerne "Installeret effekt" og "Solens retning" er fjernet. Kortet viser nu produceret i dag og produceret denne måned.

## 0.30.3

- Elbiler-fanen: "Regler for opladning" har nu samme afstand til bilkortene ovenfor som på Hus batteri-fanen.

## 0.30.2

- Forsiden, Status-kortet: mærkatet "Venter – husbatteri har prioritet" hedder nu blot "Venter". Den fulde forklaring står stadig i teksten ved bilen.

## 0.30.1

- Forsiden, Elbiler-kortet: med én bil vises batteriet i samme størrelse som Hus batteri, med bilens navn, mål og status under. Med flere biler vises den kompakte liste som før.

## 0.30.0

- Forsiden: nyt kort "Elbiler" ved siden af Hus batteri med et batteri-ikon pr. bil. Fyldes efter bilens ladestand (rød under 20 %, orange under 40 %, ellers grøn), dagens mål-SoC vises som stiplet streg, og et lyn viser, at bilen lader lige nu.

## 0.29.1

- Forsiden: målerne står nu 4 på første række (Solceller, Forbrug, Elnet, Batteri effekt). Hus batteri-måleren er fjernet, og batteri-ikonet hedder nu "Hus batteri" og står alene på anden række.
- På skærme under 1100 px lægger Status-kortet sig under målerne, så de ikke bliver for små.

## 0.29.0

- Forsiden: nyt kort "Batteri niveau" ved siden af Hus batteri-måleren. Det viser husbatteriet som et batteri, der fyldes op efter ladestanden, i samme farver som måleren (rød ved reserven, orange tæt på, ellers grøn), med reserven som stiplet streg og de kWh, der cirka er tilbage.

## 0.28.0

- "Regler for opladning" er flyttet fra forsiden og ligger nu nederst på både Elbiler-fanen og Hus batteri-fanen. Det er de samme indstillinger begge steder.
- Linket "Regler" på Solceller-fanen fører nu til Elbiler-fanen.

## 0.27.1

- Solceller, Anlæg-kortet: rækkerne "Produceret denne uge", "Produceret i år" og "Effekt-sensor" er fjernet. Kortet viser nu installeret effekt, produceret i dag, produceret denne måned og solens retning.
- De valgfrie sensorer for uge og år er fjernet fra Konfigurer.

## 0.27.0

- Forsiden: Status-kortet er flyttet op ved siden af målerne. Målerne fylder nu 2 rækker til venstre, og Status-kortet står i fuld højde til højre.
- På smalle skærme (mobil) stables blokken igen under hinanden.

## 0.26.1

- Forsiden, Status-kortet: rækken Elbiler viser nu hver bils ladestatus (fx "Venter på solproduktion") i stedet for "Ingen lader", og mærkatet viser antal biler, der lader, eller den mest relevante status.

## 0.26.0

- Solceller: Anlæg-kortet viser "Produceret i dag" i stedet for "Produceret i alt" samt "Produceret denne uge", "denne måned" og "i år" fra tre nye valgfrie energi-sensorer under Konfigurer. "Solcelleproduktion i alt" er fjernet fra konfigurationen.

## 0.25.2

- Rediger-formularerne for elbil og husbatteri er sat op i sektioner med ens kolonner og felter på linje: Bil / Lader / Plan for elbiler, og Sensorer / Batteri / Kommandoer for husbatteriet.

## 0.25.1

- Forsiden: "Husforbrug" hedder nu "Forbrug". Gaugen viser husforbruget i blå og elbilernes ladning som et ekstra segment i lilla, og teksten under siger "heraf X W husforbrug · Y W elbil".

## 0.25.0

- Sol prioritet i tre zoner for husbatteriet som nr. 1: over "Prioriter indtil (%)" vinder bilen (eksport + batteriets ladeeffekt, og batteriet må aflade til bilen); mellem det nye "EV buffer (%)" og "Prioriter indtil" har batteriet forrang, og bilen kører højst med min. ladestrøm (starter kun, hvis solen alene dækker den); under "EV buffer" stopper bilen. EV buffer holdes altid under Prioriter indtil.
- "Prioriter under (%)" er fjernet (altid 0), og "Prioriter over (%)" hedder nu "Prioriter indtil (%)".
- Ny elbil-status "Lader fra sol – min. strøm".

## 0.24.0

- Ny regel "Husbatteri må lade bilen over øvre grænse" (standard til, vises med husbatteri som nr. 1): er batteriet over "Prioriter over", må dets ledige afladeeffekt bruges til at lade bilen, når solen ikke rækker. Falder batteriet under grænsen, stopper bilen igen. Slået fra: bilen får kun solstrøm, og batteriets afladning trækkes fra som før.

## 0.23.0

- Sol prioritet: uden for intervallet vinder nr. 2 i stedet for "normal" brug. Med husbatteri som nr. 1 og intervallet 80–90 % får elbilen nu eksporten plus det, batteriet ellers ville lade med, når batteriet er over 90 % (eller under 80 %). Med elbil som nr. 1 vinder husbatteriet uden for bilens interval.

## 0.22.3

- Solopladning: det, husbatteriet aflader med, trækkes nu fra sol-overskuddet, uanset om overskuddet beregnes fra elnet-sensoren eller fra solproduktion − husforbrug. Før kunne bilen blive ved med at lade på husbatteriet, fordi batteriet dækkede underskuddet og nettet viste balance.

## 0.22.2

- Regler for opladning er sat op i tre ryddelige sektioner (Prioritering, Sol-ladning, Elnet) med ens kolonner og felter på linje. Sol prioritet er en vandret liste, der stadig kan trækkes eller byttes, og afkrydsningerne står samlet på én række.

## 0.22.1

- Elbil: status siger ikke længere "Lader", når bilen ikke gør det. Med en ladeeffekt-sensor vises "Starter ikke – 0 W", hvis bilen trækker under 100 W tre minutter efter start, og start-kommandoen gensendes hvert 5. minut. Bliver start-kommandoen afvist af laderens integration, vises "Start fejlede" med fejlteksten, og der prøves igen ved næste beregning.
- Historik: med en ladeeffekt-sensor tælles der ikke energi, når sensoren viser 0 W.

## 0.22.0

- Solopladning: når bilen starter, sendes kun start-kommandoen. Ladestrømmen (A) sendes første gang efter det valgte interval og justeres derefter højst så ofte. Nyt felt "Ladestrøm hvert (sek)" under Regler for opladning (standard 30 s). Stop sender som før kun stop-kommandoen.

## 0.21.1

- Forsiden: statusbar under fanerne med én chip pr. elbil og for husbatteriet: status (fx "Venter på solproduktion", "Lader fra sol", "Hold") og den korte årsag, fx "Solproduktion 300 W – kræver 1.500 W i 2 min" eller "Batteriet spares til dyrere timer senere". Klik på en chip for at gå til fanen.

## 0.21.0

- Regler: nyt valg "Sol-overskud beregnes fra". Med "Solproduktion − husforbrug" er den effekt, der er til rådighed for opladning, solcellernes produktion minus husets forbrug (minus det, husbatteriet lader med), så ladestrømmen følger solproduktionen direkte ved "Kun sol" og "Sol + billige timer". Standard er stadig elnet-sensoren (eksport).
- Nyt felt "Husforbruget inkluderer elbilens ladning" og en husforbrugs-sensor under "Vælg sensorer", hvis husbatteriet ikke har én.
- Regel-kortet viser solproduktion og husforbrug fra sidste beregning.

## 0.20.2

- "Lad nu" er nu en ægte manuel overstyring: den starter opladning med det samme, også når Smart opladning er slået fra, og også når bilen allerede er over sit mål-SoC. Den kører, til bilen er fuld, tages ud af laderen, eller du trykker "Stop Lad nu". Før blev trykket afvist stille, hvis Smart opladning var fra eller SoC var over målet.
- "Stop Lad nu" sender altid stop-kommandoen, også når Smart opladning er fra.

## 0.20.1

- Hus batteri: knappen "Rediger sensorer og kommandoer" i overskriften er erstattet af en knaprække nederst på Indstillinger-kortet med "Rediger" og "Slet", magen til bilkortene under Elbiler.

## 0.20.0

- Historik: nyt kort "Sendte kommandoer" med alle kommandoer, integrationen har sendt til ladere og husbatteri (tid, hvem, handling, entitet, service, OK/fejl). De seneste 300 gemmes og er også med i diagnostik.
- Elbil og husbatteri: "Test"-knap ved hver start-/stop-entitet i Rediger-formularen. Sender kommandoen med det samme og viser, om Home Assistant tog imod den, eller hvad der gik galt (fx en entitet, der ikke findes).
- Bilens kort viser nu også "sæt ladestrøm" som sidste kommando og markerer, at kommandoen blev sendt.
- Alle kommandoer logges på info-niveau i Home Assistants log.

## 0.19.1

- Elbil: "Lad nu", stop af "Lad nu" og ændring af start-/stop-entiteter sender nu altid kommandoen igen, også hvis integrationen troede, at laderen allerede var i den tilstand. Det gør, at stateless button-entiteter (fx Zaptec authorize/deauthorize) virker pålideligt.
- Elbil: min. ladestrøm højere end maks. ladestrøm afvises nu med en tydelig fejl i stedet for at blive rettet i det skjulte.

## 0.19.0

- Ny fane **Historik**: ladeperioder for elbiler og husbatteri med start/slut, kilde (sol/net), kWh, betalt, gennemsnitspris, sparet og SoC, samt sum for i dag, 7 dage og 30 dage. Sparet regnes som det, solstrømmen ville have kostet fra nettet, og for netopladning i forhold til dagens gennemsnitspris. Der gemmes 90 dage.
- Notifikationer i Home Assistant, når en elbil ikke kan nå mål-SoC inden deadline, når en bil skulle lade men ikke er tilsluttet, og når en kommando til bil eller husbatteri fejler. Kan slås fra under Regler for opladning. Hændelsen `electricity_optimizer_notification` sendes altid til brug i automationer.
- Diagnostik-download under Integrationer → Electricity Optimizer.

## 0.18.0

- Regler: "Sol først til" er nu en sorterbar liste "Sol prioritet" (træk rækkerne eller tryk ⇅), hvor nr. 1 altid vinder. To nye felter, "Prioriter over (%)" og "Prioriter under (%)", afgrænser nr. 1's ladestand: uden for intervallet prioriteres der ikke, og solstrømmen bruges normalt. Feltet "Elbil-sol: batteri ≥ (%)" er erstattet af intervallet (gamle værdier migreres).
- Forsiden: prisgrafen viser ladeperioder for biler og husbatteri som lyseblå felter med lodrette kanter fra start til forventet slut. Ved solopladning er slutningen et estimat, der flytter sig med solproduktion og husforbrug (stiplet kant).

## 0.17.0

- (i)-ikoner med forklaring på alle faner: hvert kort, hver måler, hvert indstillingsfelt og hver kolonne i ugeplanerne har nu et ikon, man kan holde musen over (eller tabbe til) for at læse, hvad det betyder og hvordan det bruges.

## 0.16.1

- Regler for opladning: en fremhævet linje under felterne viser nu med det samme, hvad valget i "Sol først til" og de øvrige felter betyder, så det er tydeligt, at ændringen er gemt.

## 0.16.0

- Regler: "Sol: start/stop efter (min)" er erstattet af tre enkle felter. "Elbil-sol: batteri ≥ (%)" stopper elbilens sol-ladning, når husbatteriet falder under grænsen (gælder nu uanset hvem der har sol først). "Elbil-sol: sol ≥ (W)" kræver, at solcellerne producerer mindst X W "… i mindst (min)", før bilen starter, og stopper igen efter samme tid under grænsen. Minut-feltet bruges også som start/stop-forsinkelse for sol-overskuddet.
- Nye elbil-statusser: "Venter på solproduktion" og "Mangler solcelle-sensor" (sæt solcelle-effekt under Konfigurer).
- Forsiden: Husforbrug er nu en gauge fra 0 til 5 kW.
- "Sådan bruges solstrømmen" beskriver de aktuelle betingelser for sol-ladning.
- Release notes vises nu i HACS ved opdatering.

## 0.15.0

- Forsiden: gauges for solceller (0 til maks. kWp, altid gul/orange), elnet (køb rød til venstre, salg grøn til højre), batteri-effekt (minus ved afladning) og husbatteri-% (0–100, rød ved reserven).

## 0.14.0

- Regler for opladning forenklet: korte overskrifter på én linje, (i)-ikon med forklaring ved hvert felt, og felter uden betydning skjules.

## 0.13.0

- Forsiden: Batteri effekt vises som halvcirkel-gauge med de kendte farver.

## 0.12.0

- Forsiden: priskortene over diagrammet er fjernet. Diagrammet har en lodret nu-streg med prisen lige nu i toppen, og elbilernes planlagte ladetimer er tegnet ind med en farve pr. bil.

## 0.11.2

- Hus batteri: planvisningen matcher elbilernes (samme højde, timeinddeling, dagsmarkører og forklaring).

## 0.11.1

- Forsiden: Elnet står før Hus batteri, og et nyt kort viser batteriets effekt i W.

## 0.11.0

- Kilde (kun sol / sol + billige timer / kun billige timer) vælges pr. ugedag for både elbiler og husbatteri.

## 0.10.1

- Indstillingsfelter står på én linje; kompakte felter i ugeplanen.

## 0.10.0

- Forsiden: live-række med solproduktion, husforbrug, batteri og elnet.

## 0.9.0

- Hus batteri: lad kun fra nettet, når solprognosen for dagen er under X kWh. Tidspunkter i 24-timers format.

## 0.8.0

- Ugeplan for husbatteriet (til/fra, netopladning, fuldt senest, mål-SoC pr. dag). Elbilernes ugeplan vises altid.

## 0.7.4

- Versions-banneret fra 0.6.1 er fjernet igen.

## 0.7.0 – 0.7.3

- Ugeplan pr. elbil (til/fra, klar senest, mål-SoC pr. ugedag).
- Panel-scriptet serveres fra en versioneret sti, så proxyer ikke viser en gammel udgave.

## 0.6.0 – 0.6.1

- Regler for opladning: sol-overskud, prioritering mellem elbil og husbatteri, hovedsikring, min./maks. ladestrøm og ladeeffekt-sensor pr. bil.

## 0.5.0

- Elbil: ladehastighed i ampere (A) i stedet for kW, antal faser og valgfri strømgrænse-entitet.

## 0.4.0 – 0.4.2

- Fanen Hus batteri: live status, regler for normal/hold/lad fra nettet, manuel styring.
- Rettelser: opsætningsformularen mistede ikke længere værdier, og fanerne Solceller/Elbiler viste ikke længere batteri-siden.

## 0.3.0

- Fanen Elbiler: flere biler med SoC-, start- og stop-entitet, smart opladning i de billigste timer inden deadline.
