# Hover Pads

En webbsida med rutor som spelar ljud och/eller skickar MIDI när man för musen över dem.

**Prova:** https://johbom.github.io/misk/

Huvudmenyn har symboler: ♪ **Toner**, staplade noter för **Ackord**, en kurva för **XY**, reglage för **Inställningar** och ⓘ **Om**, som berättar vem som skapat appen och om MISK och TFH Sensory, och längst ned vilken version som körs. På smal skärm står symbolen ovanför texten.

**Enkel eller avancerad version:** överst under Inställningar väljer man **Enkel** eller **Avancerad** (förval: **Enkel** första gången appen öppnas; den som redan använt appen behåller Avancerad). Den enkla versionen visar inte stegsequencern (Seq-knappen, stegraden och dess inställningar under Instrument; en sequencer som var på slås av och slingorna stoppas, även när ett preset laddas) inte **● Spela in** på Toner och XY (en pågående inspelning och inspelningsläget avslutas; inspelningar som redan finns på rutorna spelas som vanligt) och inte klangen **Inspelning** på XY (inspelningens vågform; var den vald blir det Sinus), inte MIDI-statusen uppe till höger, inte fliken **Ut, MIDI & OSC** (ljudet slås på om det var avstängt), inte **Skruva själv** och **Läge på rutan** under Ljud och Instrument, och inte de finaste reglagen: **Avancerat (voicing)** för ackorden (slås av) och arpens **Tonlängd** och **Retrigg**, och bland effekterna (XY:s Effekter) delayns **Synk** och **Post-filter** med dess Frekvens, Q och Placering. Allt annat är som vanligt. Valet sparas för sig i webbläsaren (`hoverPadsLevel`), inte i Profil/preset.

**Profiler (för läraren):** under Inställningar → Profil/preset sparas en profil per person: spelsätt och tider, ögon-, kontakt-, ansikts- och joystickstyrning, rutstorlek, kontrast, vilka knappar som syns och Enkel/Avancerad (`js/profiles.js`, nycklarna `PUPIL_KEYS`). Ett preset innehåller då musiken, inspelade ljud på rutorna, Enkel/Avancerad, vilken sida man stod på (Toner, Ackord eller XY) och *vilket styrsätt* som gäller (mus, ögon, kontakt, ansikte, joystick, tangentbord); inställningarna för varje styrsätt, och ansiktskalibreringen ligger i profilen och är desamma i alla presets. Song, arpeggiator och sequencer följer presetet. Knappen **Spara** i spelraden (Toner, Ackord, XY) öppnar sparavyn: namn (förslaget är det aktiva presetet, så ett tryck på Enter skriver över det), vad som sparas, och listan med sparade presets där man kan skriva över, byta namn och ta bort. Presetraden med ◀ ▶ på spelsidan visas som standard när det finns presets (kan stängas av under Profil/preset). Varje profil har en egen presetlista (`hoverPadsUserPresets:<id>`); utan vald profil gäller de gamla nycklarna. Profilen väljs under Inställningar, i sidhuvudet eller via **Vem spelar?** på startskärmen (också `?profil=Namn`). Ändringar i styrning och visning sparas i den valda profilen av sig själva (kan stängas av). Profilerna kan exporteras och importeras med presets (importen rensas och namn görs unika). De ligger i `hoverPadsProfiles` på enheten: Återställ behåller dem, Radera allt tar bort dem. Ej provat med riktig hårdvara.

**Byst som följer ansiktet:** Inställningar → Styrning → Ansikte → *Byst som följer ansiktet* (Av / Bakgrund / Infälld bild; `js/facemask.js`). En stiliserad figur i fem varianter: **människa** (illustrerad stil med stora ögon, rodnad, små läppar och mjuka färger; fem karaktärer under *Karaktär*: Elegant med långt vågigt hår och mittbena, Page med rak lugg, Gentleman med helskägg, Professor med bakåtstruket hår, runda glasögon och mustasch, och Gipsbyst: matt vit antik byst med lockar, tomma ögon och små sprickor, hela bysten får färgen du väljer under Hudton; valet föreslår ett passande hår; Gentleman och Professor har inga ögonfransar), **lejon** (hotfullt: smala gula ögon under tunga bryn, ärr, rynkor och synliga hörntänder), **räv**, **robot** (som Eve i Wall-E: vit blank äggformad kropp, svävande huvud med en svart platta där ögonen är lysande blå ovaler; brynen och leendet visas som ögonlockets form, och huvudet hänger på en fjäder som studsar efter rörelser) och **sengångare** (rund, med ljus mask och mörka ögonfläckar, ler alltid lite). Hudton/material, hår/ljus och dräkt väljs bland dämpade och metalliska färger (för roboten är *Hudton* skalet och *Hår* ljusets färg; för sengångaren är *Hudton* den ljusa masken och magen och *Hår* pälsen).  Bysten följer huvud, blink, mun, leende, tunga, ögonbryn (var för sig), blick, uppspärrade eller hopknipna ögon, leende på ena sidan, sur mun, rund/puckelmun och uppblåsta kinder. Den ligger ovanpå kamerabilden om den visas, eller ensam (sätt *Kameran på spelsidan* till Av). Kameran måste vara på för att läsa ansiktet. Canvasen (480×540, bara vektorformer) ritas bara på spelsidorna och bara när värdena ändras (högst ~30 gånger/s). Kalibrering, omfång och dödzon gäller. Ej provat med riktig kamera (vänster/höger för blinkning är okontrollerad).

**Fler ansiktsrörelser och kalibrering:** förutom vrid, nicka, luta, blinka, mun, bredd, leende och tunga finns som källor för Kopplingar (och i livelistan, panelen på spelsidan och bysten): ögonbryn vänster och höger (höjt/sänkt), blick i sidled och upp/ned, spärra upp ögonen, kisa, le med vänster/höger mungipa, sur mun, puckla munnen, blås upp kinderna och rynka näsan (`js/face/engine.js`, blendshapes från MediaPipe). De kalibreras som övriga: neutralläget mäts vid Kalibrera, omfånget (hur stort utslaget ska vara för fullt värde) kan ställas in för hand under *Fler rörelser* och sparas med inställningarna, och dödzonen gäller ögonbryn och blick. **Enkel kalibrering** (knapp bredvid Kalibrera) mäter neutralläget i 2 s och låter sedan användaren röra ansiktet fritt i högst 20 s: alla rörelser mäts samtidigt och bockas av i en lista när de märkts. Tryck Klar för att avsluta tidigare. Omfånget sätts till 85 % av det största utslaget för varje rörelse som märkts; övriga behåller sitt värde. **Kalibrera rörelseomfång** gör det i fyra korta omgångar (huvudet, munnen, ögonen, bryn och kinder): rörelserna i en omgång görs i valfri ordning och bockas av, och omgången slutar när alla märkts eller efter 9 s (någon halv minut totalt). Riktningen på blicken (höger/vänster) och vilken sida som är *vänster* mungipa/ögonbryn är ej provad med riktig kamera.

**Symbolstöd under Inställningar:** underflikarna (Instrument, Ljud, Styrning, Visning, Ut/MIDI & OSC, Profil/preset), varje rubrik och profilerna under Snabbval har en symbol framför texten. Toner, Ackord, XY, Arp, Seq, Formation och Spelsätt använder samma symboler som menyn och spelraden, och valet Toner/Ackord för tangenterna har menyns notsymboler.

**Symboler i snabbvalen och knappgrupperna:** skalorna har en glad (dur) och en ledsen (moll) min, och Pentatonisk och Blues en trappa med skalans toner (blå tonen som en ring). Kromatisk har ett pianoklaviatur (alla tangenter). Skalans symbol syns också på tonartsknappen i spelraden (☺ C dur). Notvärdena för arpeggiatorn och sequencern visas som noter (hel-, halv-, fjärdedels-, åttondels- och sextondelsnot, triol med en 3:a), och Retrigg med en pil framåt (av) eller runt (på). I formations- och tonartsrutan har raderna *Antal rutor/ackord*, *Oktav* och *Mellanrum* en symbol framför. Samma symboler syns under Inställningar → Instrument.

**Symboler i startguiden:** utöver sida, spelsätt, formation och XY-klang har guiden symboler för rubrikerna (Grundton, Skala, Antal rutor, Trumset, Ljudeffekter, Toner, Omfång, Reverb), skalorna (samma som i snabbvalet), trumseten (trumma, trummaskin för 808/909, kassett för Lo-fi, conga för Slagverk) och ljudeffekterna (discokula, högtalare för Reggae & dub, fjäder för Tecknat & lek), ljudgrupperna (våg, strängar, marimba, FM, wavetable, röst, flöjt, korn), reverbnivåerna (fler bågar = mer reverb) och en penna för Egen ackordrunda.

**Oktav i startguiden:** väljer man sidan Ackord har tonartssteget också raden **Oktav** (1–6, samma som Oktav i tonartsrutan). Provlyssningen spelar ackorden i den oktaven, och valet följer med när guiden är klar.

Hover Pads är en app från **TFH Sensory**. TFH-loggan står uppe till vänster vid rubriken, på startrutan och i Om-rutan. Den länkar till [tfhsensory.se](https://tfhsensory.se) i en ny flik. På smal mobil ligger loggan på raden med Lås och MIDI.

Under rubriken i Om-rutan står sloganen **Intryck Uttryck Avtryck** (på svenska även i den engelska versionen).

Om-rutan har också en **ansvarsfriskrivning**: appen är gratis och tillhandahålls i befintligt skick, och TFH tar inget ansvar för hur den används eller för fel, buggar och andra problem.

## Integritet och GDPR

Om-rutan har ett avsnitt **Integritet och GDPR** (på engelska *Privacy and GDPR*). Fakta som gäller för appen:

- **Ingen statistik eller spårning:** inga cookies, ingen besöksstatistik, inga annonser och inga skript eller typsnitt från andra företag. Det finns inget konto, och appen skickar inget om hur den används.
- **Lagring på enheten:** inställningar, presets, egna ackord, språk och senast öppna flik ligger i `localStorage`. Nycklarna börjar med `hoverPads`, och därtill finns `midiOut`. Inspelningar och rutornas ljudfiler ligger i IndexedDB (databasen `hoverPads`, tabellen `rec`). Appens filer ligger i service workerns cache. Inget lämnar enheten.
- **Webbhotell:** GitHub Pages ser besökarens IP-adress och sparar den i loggar av säkerhetsskäl, enligt GitHubs integritetspolicy. Ägaren av webbplatsen får inte se loggarna.
- **Mikrofon:** används bara för egna inspelningar (● Spela in på Toner och XY), efter webbläsarens fråga om lov. Den är på bara medan inspelningen pågår (högst 10 s) och stängs direkt; ingen lyssning i bakgrunden. Inspelningen sparas bara på enheten, skickas ingenstans och följer med de presets du sparar (också i exporterade presetfiler). Den finns kvar tills man tar bort den (✕ Ta bort, en ny inspelning eller Radera sparade uppgifter).
- **Kamera:** används bara för **Ansiktsstyrning** (Inställningar → Styrning → Ansikte), och först när man själv slår på den, efter webbläsarens fråga om lov. Bilden bearbetas på enheten (MediaPipe Face Landmarker, filerna ligger i `js/face/vendor`, ingen nätverkstjänst) och sparas eller skickas aldrig. Kameran stängs när funktionen slås av eller appen döljs. Kopplingarna (vilken ansiktsrörelse som styr vad) ligger i `localStorage` (`hoverPads`, fältet `faceMap`) och följer med i Profil/preset (när en profil är vald hör de till profilen i stället).
- **Annat:** Web MIDI frågar om lov först.
- **Att tänka på:** inga personuppgifter samlas in, så det behövs ingen cookie-ruta och inget samtycke. Det man själv skriver in, till exempel presetnamn, och det man spelar in sparas däremot lokalt. På delade enheter bör man därför undvika namn och känsliga uppgifter. En röstinspelning kan räknas som en personuppgift: spela bara in den som vet om det och vill, och ta bort inspelningar som inte behövs.
- **Återställ appen** (längst ned under Inställningar, under alla underflikar): **Återställ inställningarna** tar efter en bekräftelse bort alla sparade inställningar – ackord, tangenter, tillgänglighet, sequencer, flikar, valt preset – och startar om appen som vid första besöket, i den enkla versionen. **Profil/preset**, inspelningarna och rutornas ljudfiler och språket finns kvar. Bredvid finns **Radera allt, även presets och inspelningar**, som är samma sak som knappen i Om-rutan nedan. Bekräftelsen är appens egen ruta (Nej är förvalt), som går att använda med pekare, blick, kontakt och tangentbord.
- **Radera sparade uppgifter:** en knapp i Om-rutan (och *Radera allt* under Inställningar) tar bort alla `hoverPads…`-nycklar, `midiOut` och databasen med inspelningar efter en bekräftelse, och startar sedan om appen i samma språk. Cachen med appens filer ligger kvar, så appen fungerar fortfarande utan internet. Vill man ta bort allt, även filerna, rensar man webbplatsdata i webbläsaren.

Överst i Om-rutan finns en **QR-kod** till `https://johbom.github.io/misk/`. Den är en fast fil, `icons/qr-app.svg`, så den fungerar utan internet och utan någon QR-tjänst. Den skapas med `tools/make_qr.py`, som kräver `pip install segno`.

## Engelska / English

Appen finns på **svenska och engelska**. Språket väljs med knapparna **Svenska / English** på startrutan och i Om-rutan, eller med adressen: [?lang=en](https://johbom.github.io/misk/?lang=en) och [?lang=sv](https://johbom.github.io/misk/?lang=sv). Valet sparas. Första gången följer appen webbläsarens språk (svenska om webbläsaren är på svenska, annars engelska); den som redan använt appen behåller svenska. I den engelska versionen leder TFH-länkarna till [specialneedstoys.com](https://specialneedstoys.com), alla 565 ljud har engelska namn (sökningen hittar både svenska och engelska namn), decimaler skrivs med punkt, och startguiden visar ackordens funktion med romerska siffror (I, IV, V, vi …). Installerad som app på engelska får den ett eget appnamn och en egen beskrivning (`manifest-en.webmanifest`). Egna presetnamn översätts aldrig.

Tekniskt: appen skrivs på svenska, och `js/i18n.js` översätter sidan medan den körs – även text som skapas senare (loggraden, listor, startguiden). Ny text i gränssnittet behöver en rad i ordlistan `EN` (eller ett mönster i `EN_PATTERNS` om den innehåller siffror och namn); längre stycken med länkar markeras med `data-i18n` och har sin engelska text i `EN_HTML`.

## Flikar

När appen öppnas väljer man var man vill börja – **Toner**, **Ackord**, **XY** eller **Inställningar** – med stora knappar. Klicket startar också ljudet (webbläsare kräver ett klick först). Det man använde senast är markerat och har fokus, så Enter eller en kontakt startar direkt där.

### Trumset (sidan Toner)

Rutorna på sidan **Toner** kan spela ett **trumset** i stället för toner. Välj ett trumset under rubriken *Trumset* i listan *Ljud* i spelraden (*Trumset: Akustiskt*, *Trumset: 808* …; gruppen finns bara på sidan Toner, och väljer man ett vanligt ljud i listan spelar rutorna toner igen), eller under *Inställningar → Instrument → Toner*: *Rutorna spelar* (Toner eller Trumset) och sedan *Trumset* (visas bara när Trumset är valt; det valda setet minns även när man går tillbaka till toner):

- **Akustiskt** – bastrumma, virvel, hihat (stängd, öppen, pedal), tre tommar, crash, ride, ride-klocka, splash, kantslag, tamburin, handklapp och koskälla, med lite reverb.
- **808** – den klassiska trummaskinen: lång, mullrande bastrumma, metalliska hihattar, handklapp, tommar, koskälla, cymbal, claves, maracas och congas.
- **909** – hårdare och mer house/techno: bastrumma med klick, brusig virvel, två bastrummor och två virvlar, tommar, crash, ride, tamburin, shaker och koskälla.
- **Lo-fi** – dovt och grynigt (lågpassfilter, distorsion och färre bitar), för hiphop och lo-fi-beats.
- **Slagverk** – congas (låg, hög, dämpad), bongos, timbales, koskälla, agogo, claves, träblock, shaker, guiro och triangel.

**Ljudeffekter** väljs på samma sätt (*Ljudeffekter: Disco* … i listan *Ljud*, eller under *Inställningar → Instrument → Toner*, och i startguiden). Varje ruta spelar en hel effekt som klingar ut av sig själv – bra för orsak och verkan. Allt syntetiseras, inga ljudfiler:
- **Disco** – syntrummor (pew!), syntrumvirvel, laser och dubbellaser, disco-visselpipa, sirén, orkesterslag, stor handklapp, öppen hihat, tamburin, koskälla, uppsvep, nedsvep, rymdbubbla och glitterregn. Med lite eko och reverb.
- **Reggae & dub** – dubsirén (ylande, snabb, stigande och pip), lufthorn (kort och långt), skott, bomb, fallande bomb, dubvirvel, kantslag, fjäderkrasch (som när man stöter till fjäderreverben), tillbakaspolning, skivskrap, visselpipa och åska. Med långt, mörkt dubeko.
- **Tecknat & lek** – boing, glidflöjt upp och ner, busvissling, plopp, cykeltuta, bubblor, mynt, hopp, kraft, dörrklocka, ta-da, applåd, xylofonrusch, ba-dum-tss och smäll.

Effekterna visar sina namn på rutorna och skickar MIDI 36, 37, 38 … (C1 och uppåt), som på en vanlig padkontroller. Nivåerna är uppmätta mot trumsetens virvel; långa, tonande effekter (sirén, lufthorn) ligger lite lägre.

De vanligaste trummorna visas med en **symbol** i stället för namn (bastrumma, virvel, kantslag, tommar – större symbol = lägre tom, hihat stängd/öppen/pedal, crash, splash, ride, ride-klocka, handklapp, koskälla, tamburin, maracas, shaker, claves, träblock, triangel, congas och bongos); namnet finns kvar som verktygstips och för skärmläsare, och övriga trummor visar namnet. Varje ruta visar också trummans General MIDI-nummer, så att MIDI ut träffar rätt trumma i en trumsampler (GM-trummor ligger oftast på kanal 10 – ställ in kanalen under *Ut, MIDI & OSC*). Har man fler rutor än trummor börjar setet om. Allt syntetiseras i appen (inga ljudfiler). Trummorna klingar alltid ut av sig själva, går förbi syntens effekter och har en egen reverb per set. Öppen hihat tystas av stängd hihat och pedal, som på ett riktigt trumset. Med **arpeggiatorn** blir trummorna rytmer: håll flera trummor så spelas de i tur och ordning i takt (fler oktaver = fler slag på samma trumma, inte högre tonhöjd). Grundton, oktav och skala döljs när ett trumset är valt;  Trumsetet följer med i *Profil/preset* och kan väljas i startguiden.

### Startguide

Knappen **Startguide** på startsidan (och **Guide** i menyraden) frågar steg för steg om det viktigaste och ställer sedan in allt på en gång:

1. **Vad vill du spela?** – Toner, Ackord eller XY. Stegen nedan gäller Toner och Ackord; XY har egna steg (se nedan).
2. **Tonart** – grundton och dur/moll (för Toner även pentatonisk, blues och kromatisk, och antal rutor). *Lyssna* spelar en kort slinga.
3. **Ackordmall** (bara Ackord) – färdiga ackordföljder som räknas ut från tonarten med funktionsbeteckningar: T = tonika, S = subdominant, D = dominant och parallellerna Tp, Sp, Dp. I dur: *Grundackorden* (T S D), *Pop* (T D Tp S), *50-tal* (T Tp S D), *Visa* (T S D⁷ Tp), *Alla sex*, *Jazz II–V–I*, *Blues* och *Hela tonarten* (8 rutor med D⁷ och dubbeldominant). I moll (små bokstäver = mollackord): *Grundackorden* (t s D), *Moll-pop* (t sP tP dP), *Andalusisk* (t dP sP D), *Ballad*, *Alla sex* och *Hela tonarten*. Mallen spelas upp när man väljer den. Överst ligger *Egen ackordrunda*: den utgår från de ackord du har nu, och när du väljer den kan du ställa in antal ackord (2–12) och grundton och typ för varje ackord direkt i guiden. Varje ackord visar sin funktion i tonarten (T, S, D, Tp …) om det har någon, och spelas upp när du ändrar det; *▶ Lyssna* spelar hela rundan.
4. **Spelsätt** – Håll, One-shot, Längd eller Ligg kvar, och arpeggiatorn av/på.
5. **Formation** (Toner och Ackord) – Rutnät, Cirkel, Ring, Bikupa, Strängar eller Båge.
6. **Ljud** – de färdiga ljuden (provlyssnas direkt). För Toner finns också trumseten, som spelar en kort takt när man väljer dem. Det är sista steget: knappen heter där *Börja spela*. Utgångarna (ljud i appen, MIDI) lämnas som de är och ställs under Inställningar → Ut, MIDI & OSC.

**För XY** frågar guiden bara om det XY använder: *Klang* (provlyssnas med en kort glidning), *Omfång* i oktaver (1–5, högerkanten är C7), *Reverb* (Torr, Lite, Mellan, Mycket) och arpeggiatorn av/på (sista steget, med knappen *Börja spela*). Tonart, spelsätt, formation och utgångar lämnas orörda, eftersom XY glider steglöst i tonhöjd och inte skickar MIDI.

Avbryter man (✕ eller Esc) ändras ingenting. Knapparna Tillbaka och Nästa ligger på samma ställe i alla steg.

I spelläge (**Toner** och **Ackord**) syns bara rutorna, ljudval och volym. Allt annat finns under fliken **Inställningar**.

- **Toner** – 1 till 32 rutor (12 från början), en ton per ruta; antalet väljs under *Inställningar → Instrument → Toner*. Välj grundton, oktav och skala (dur, moll, pentatonisk, blues, kromatisk). Rutorna med skalans grundton (i alla oktaver) är ljusare, och markeringen flyttar med när grundton, skala eller antal ändras. Dra en ljudfil (wav/mp3) till en ruta för att byta dess ljud; högerklicka för att ta bort den. Ljudfilen följer spelsättet, precis som tonerna.
  - **Spela in till rutorna:** **● Spela in** i spelraden (sidan Toner) slår på inspelningsläget – rutorna får en streckad ram och spelar inte (inte heller när man svävar över dem). Tryck på en ruta (mus, finger, tangent, kontakt eller joystick) för att spela in från mikrofonen till den rutan; tryck igen för att sluta (högst 10 sekunder – rutan blir röd och räknar ned). **Tystnaden i början och slutet klipps bort automatiskt** (allt under ca −28 dB av toppen, med 15 ms marginal före och 80 ms efter), och ljudet normaliseras. Inspelningen blir rutans ljudfil. **En ruta med inspelning syns tydligt:** röd ram, en röd prick i hörnet, längden i sekunder överst och inspelningens vågform längst ned (en dragen ljudfil får en not i stället för pricken); namnet och längden finns också för skärmläsare. **✕ Ta bort** och sedan en ruta tar bort rutans inspelning; **Klar** (samma knapp) går tillbaka till att spela. Rutornas ljudfiler – inspelade och dragna – sparas i webbläsaren och finns kvar efter omladdning. (XY:s inspelning klipps på samma sätt.)
- **Ackord** – 2 till 8 rutor. **Högerklicka på en ruta/boll** för att byta dess ackord direkt (grundton + typ: dur, moll, 7, maj7, m7, 6, m6, 9, add9, sus2, sus4, dim, dim7, m7b5, aug); inget spelas medan menyn är öppen, och klick utanför eller Esc stänger den. Samma val finns också under Inställningar. Valfri bas en oktav ner. Rutorna visar bara ackordnamnet.
- **Färger** – varje ackord har en egen färg som syns på rutan/bollen/sektorn/strängen och lyser upp när den spelas. Välj färg per ackord under *Inställningar → Instrument → Ackord*. Knappen *Standardfärger* ger 1 röd, 2 gul, 3 grön, 4 blå, 5 orange, 6 lila, 7 rosa, 8 turkos, 9 limegrön, 10 brun, 11 indigo, 12 grå (det är också startläget); *Boomwhackers* färgar i stället efter ackordets grundton, som tuberna: C röd, D orange, E gul, F ljusgrön, G mörkgrön, A mörkblå, B lila (C-ackord blir röda, G-ackord mörkgröna). Kors- och b-toner (t.ex. Bb) får en blandning av grannfärgerna. Kulörerna står i `BOOMWHACKERS_COLORS` i `js/core.js` och är lätta att ändra. *Ingen färg* tar bort alla färger.
- **Harpa i strängläge** – med formationen *Strängar* spelar en sträng hela ackordet när musen förs över den, precis som förut. **För musen längs strängen** (utan att trycka), **eller håll inne musknappen (eller fingret) och dra:** första anslaget på en sträng spelar hela ackordet, och stannar du kvar och rör dig upp eller ner längs strängen går den över i harpläge – ackordets toner knäpps en och en över två oktaver, lägst nertill och högst upptill (t.ex. C E G C E G C). Prickarna på strängen visar var tonerna ligger. Man måste en bit in på nästa tons del av strängen innan den knäpps, så att en pekare som darrar vid gränsen inte knäpper samma toner om och om igen. **Varje finger (och musen) har sitt eget läge på strängen**, så flera fingrar kan spela på samma sträng – förut läste fingrarna varandras läge, och två fingrar som drogs mot varandra på en sträng knäppte alla toner om och om igen (hundratals toner i sekunden) tills appen kraschade. Som extra skydd knäpps högst 24 toner per 200 ms, alla fingrar tillsammans. Med aktiveringstid (t.ex. profilen *Ögon – spela*) knäpper bara tryck och dragning, inte en svävande pekare. Felsökning: öppna sidan med `#harpdebug` sist i adressen så visas överst vad harpan registrerar (tryck, rörelser, sträng, ton).
- **XY** – en XY-platta där **varje muspekare och varje finger är en egen oscillator**. **X = tonhöjd** som steglöst frekvensglissando (inga fasta toner), **Y = highcut** (brant lågpassfilter, 24 dB/oktav med lite resonans) som öppnar uppåt och följer tonhöjden: längst ned hörs bara grundtonen (dovt), längst upp alla övertoner (helt öppet) – lika tydligt i hela registret. Skillnaden hörs mest på övertonsrika klanger (Fyrkant, Bred). En ren sinus har inga övertoner att filtrera bort, så med klangen **Sinus** styr Y i stället **vibrato**: inget längst ned, djupt och lite snabbare längst upp – varje finger har sitt eget. Klangerna med få övertoner (**Sinus, Triangel, Varm**) får dessutom **FM** på Y: ren längst ned, allt fler övertoner uppåt, så att Y hörs lika tydligt som på Fyrkant och Bred. Musen låter så länge den är över ytan, fingrar så länge de rör skärmen – flera fingrar ger flera röster samtidigt. Varje pekare ritar ett glödande spår i egen färg som bleknar bort. Svaga linjer visar skalans toner (grundtonen tydligast) bara som orientering. Högerkanten är alltid **C7**; omfånget (1–5 oktaver, 5 från början = **C2–C7**) väljs under *Inställningar → Instrument*. Tonen tystnar direkt när fingret släpper eller musen lämnar ytan – reverb och delay klingar ut som vanligt. XY har **egen klang** – välj *Sinus, Triangel, Varm, Fyrkant*, *Bred* (fem ostämda sågtänder i stereo) eller *Inspelning* (se nedan; Sågtand är borttagen – den som hade den får Bred) med knapparna **Klang** i spelraden (ljudlistan för rutorna döljs på XY-sidan) – och **egna effekter**: knappen **Effekter** i spelraden öppnar samma effekter som rutornas ljud har (Drive, Chorus, Delay med Synk till tempot, Delaytid, Feedback, Reverb och Rumsstorlek), i en egen effektmotor för XY. Samma reglage finns under *Inställningar → Instrument → Effekter för XY*, och de sparas med inställningarna och i *Profil/preset*. Reverben är samma värde som guidens *Reverb* för XY. Rutornas ljud och effekter påverkar alltså inte XY, och XY:s effekter påverkar inte rutorna. Vickar man pekaren eller fingret blir det vibrato (även i arpeggio). **Skala (kvantisera):** knappen **Skala** i spelraden på XY, eller *Håll i skalan* under *Instrument → XY-platta*, får tonhöjden att hoppa till närmaste ton i tonarten i stället för att glida steglöst. Tonarten är samma grundton och skala som på Toner, och den visas på knappen när den är på (t.ex. *C dur*). Skalans linjer blir då tydligare, eftersom varje linje är en ton man hamnar på. Byten mellan toner glider på cirka 12 ms så att det inte klickar. Arpeggiot på XY följer med. När Skala är på visas också **Tonart**-knappen på XY, direkt efter Skala. Den öppnar samma ruta som på Toner, med grundton och skala men utan oktav. På smala skärmar visar Skala bara ikonen, Tonart bara grundtonen, och Volym står utan ord, så att spelraden ryms. Namnen finns kvar för skärmläsare.
  - **Spela in och spela granulärt:** knappen **● Spela in** (röd prick) på XY spelar in från mikrofonen i högst 10 sekunder (tryck igen för att sluta; knappen visar en stoppruta och räknar ned). På telefon står den som en ikon på samma rad som klangerna. Mikrofonen stängs direkt efteråt. Klicket på knappen går alltid fram, även på ikonen medan den räknar ned, och ett klick precis efter ett stopp (medan förra inspelningen görs klar) eller medan webbläsaren frågar om mikrofonen väntar in den i stället för att tappas eller starta två inspelningar. Inspelningen normaliseras, sparas i webbläsaren (finns kvar efter omladdning) och XY byter till klangen **Inspelning**, som visar vågformen. Varje pekare spelar då korta, överlappande korn (90 ms, ett nytt var 30:e ms, lite slumpad plats och stereo, räknade i ljudtråden med mjuka fönster så att det inte knastrar): **X = var i inspelningen**, **Y = tonhöjd** en oktav ned till en oktav upp (mittlinjen = som inspelat; med *Skala* i hela halvtoner). Går genom XY:s effekter. Mikrofonen kräver att man tillåter den för sidan; om den inte startar säger appen varför (felkoden först). På iPhone ställs ljudet om till uppspelning och inspelning medan inspelningen pågår.
- **Avancerat (voicing)** – kryssa i under *Inställningar → Instrument → Ackord* för att välja voicing per ackord: *grundläge*, *1:a/2:a/3:e omvändning* (3:e kräver fyrklang), *öppen* eller *drop 2*, plus *oktavläge* −1/±0/+1 och **bas**: en egen baston under ackordet (snedstrecksackord, t.ex. *C/E* eller *C/G*). Ackordnamnet visar basen, och en vald baston spelas även om *Bas* är avkryssat. Valen syns både i listan och i högerklicksmenyn (som då också visar tonerna). Slår du av avancerat läge spelas ackorden i grundläge igen, men dina val sparas.
- **Slumpad voicing** – kryssa i under *Inställningar → Instrument → Ackord* (av från början, finns i både enkel och avancerad version). Då läggs ackordet på ett nytt sätt **varje gång det slås an**, men **basen är alltid samma ton** (grundtonen, eller den valda bastonen i ett snedstrecksackord – basen spelas då alltid, även om *Bas* är avkryssat). Treklangen (grundton, ters och kvint, eller sus/dim/aug) slumpas i *grundläge*, *1:a* eller *2:a omvändning*, och varje färgton (sjuan, sexan, nian …) läggs antingen **nedflyttad inne i ackordet** (närmast ovanför ackordets lägsta ton) eller **ovanpå** hela läget. Ackordet hålls runt samma tonläge (ett läge som börjar högt läggs en oktav lägre om det ryms ovanför basen), och samma läge två gånger i rad undviks. Gäller i stället för ackordens egen voicing (den listan gråas ut), också med arpeggiatorn och sequencern. Sparas med inställningarna och i Profil/preset.

**Snabbknappar i spelraden:** **Styrning** (alla sidor) visar hur du spelar just nu och byter med ett tryck: under en profil byts profilens styrsätt (med dess egna inställningar), utan profil läggs en färdig styrning på (Mus, Ögon, Kontakt, Tangentbord) eller Inställningar öppnas (Ansikte, Joystick). **Verktyg** samlar de mindre vanliga knapparna (Seq, Song, FX-platta, Boll, Position och den röda inspelningsknappen) i en meny; en siffra visar hur många som är på. Finns det bara ett verktyg på sidan ligger det i raden som vanligt. **Formation** (sidorna Toner och Ackord) visar vald formation och öppnar en liten ruta där man byter med ett tryck. Där väljs också **antal**: 4, 8, 12 eller 16 rutor på Toner (andra antal finns under *Instrument*), och på Ackord 2–12 ackord med ett skjutreglage, och **mellanrummet** mellan rutorna med ett skjutreglage (samma som *Instrument → Formation → Mellanrum*; för ringen mellanrummet mellan sektorerna). **Tonart** (sidorna Toner och Ackord, t.ex. *C dur*) öppnar en ruta med de tolv grundtonerna, oktaven (på sidorna Toner och Ackord, var för sig, upp till oktav 6) och skalorna (skalorna visas inte på sidan Ackord). Tonarten gäller hela instrumentet. Ackorden på sidan Ackord följer med, var tonarten än ändras (tonartsrutan, *Instrument* eller guiden):
- **Ny grundton:** ackorden flyttas lika många halvtoner.
- **Ny skala:** ackord som hör till skalan byggs om på samma skalsteg i den nya skalan, med samma sorts ackord (treklang, sjuackord, sexackord …). C G Am F i C dur blir Cm Gm A♭ Fm i C moll. Pentatonisk räknas som dur och blues som moll, och kromatisk ändrar inga ackordtyper.
- **Ackord utanför skalan** behåller sin typ och flyttas med sitt skalsteg. E7, dominanten till Am, blir E♭7, dominanten till A♭.
- Inget ackord görs om till förminskat.
- Byter man fram och tillbaka blir det som innan.
- Ett laddat preset behåller sina egna ackord. Klick utanför rutan eller Esc stänger den. På sidan Toner med trumset syns ingen tonartsknapp. På XY syns den alltid (tonarten används där när *Skala*, kvantisera, är på), och där har rutan i stället för oktav raden **Omfång** (1–5 oktaver nedåt från C7, t.ex. 3 = C4–C7) – samma val som under *Inställningar → Instrument → XY-platta*. Ljudlistan i spelraden har ingen rubrik (skärmläsare säger ”Ljud”). På smal skärm (mobil på höjden) delar ljudlistan och *Volym* den första raden, och snabbknapparna och *Arp* ligger på raden under.

**Effekter** (bara i den avancerade versionen, sidorna Toner och Ackord) öppnar samma effektreglage som *Inställningar → Ljud → Skruva själv → Effekter* – Drive, Chorus, Delay, Delaytid, Feedback, Reverb och Rumsstorlek – för ljudet på sidan man spelar på. Ändrar man något blir ljudet *Eget: … (ändrat)*, precis som under Ljud. Under effekterna ligger också menyn **Läge på rutan** (*Styr*, se nedan), så att man kan byta vad pekarens läge på rutan styr utan att gå till Inställningar. Det är samma inställning som under *Inställningar → Instrument*.

## Inställningar (fliken)

Inställningarna är uppdelade i underflikar:

- **Instrument** (hette förr *Spel*) – allt om hur instrumentet spelar, på en flik: **formation** överst, sedan spelsätt, *Toner*, *Ackord*, arpeggiator, vibrato och *XY-platta* (förr två flikar, *Spel* och *Spelytor*). **Spelsätt** väljs med knappar vars symbol visar ljudets volym över tid. Gäller både toner och uppladdade ljudfiler:
  - *Håll (gated)* – låter så länge pekaren/fingret är kvar på rutan; ljudfilen tonas ut när man lämnar den.
  - *One-shot* – ett anslag som klingar ut av sig självt, oavsett pekaren. En ljudfil spelas hela; en ton klingar enligt ljudets volymkurva (attack + avklingning).
  - *Bestämd längd* – låter exakt den valda *Tonlängden* (0,1–3 s), även ljudfiler.
  - *Ligg kvar* – låter tills nästa ruta spelas (samma ruta igen tystar).

  **Arpeggiator** – slå på med **Arp**-knappen i spelraden (eller under *Instrument*). När arpen slås på med knappen öppnas dess inställningar i en liten, kompakt ruta under knappen (samma som under *Instrument*, utan förklaringstexterna). Rutan stängs med **✕**, med klick utanför, med Esc eller med ett tryck på **Arp** – arpen fortsätter då att spela. Knappen öppnar och stänger bara rutan (är arpen av slås den på när rutan öppnas); arpen slås av med brytaren **Arpeggiator** överst i rutan. Då spelas tonerna i det du spelar en i taget, i takt, i stället för samtidigt: en ackordruta arpeggieras, flera tonrutor som hålls (fingrar, tangenter, kontakter) arpeggieras tillsammans, och en ensam ton arpeggieras över oktaverna. Fungerar med **alla spelsätt**: *Håll* så länge du är kvar, *One-shot* och *Längd* en viss tid, *Ligg kvar* tills nästa ruta – byter du ackord fortsätter arpeggiot i takt. Inställningar: *Mönster* (Upp, Ner, Upp & ner, Slump, Spelordning, **Strum** och **Strum ner & upp**: hela ackordet på varje slag, tonerna snabbt efter varandra nedifrån och upp som när man drar över gitarrsträngar – högst 30 ms mellan tonerna, tätare om slaget är kort – och alla tystnar samtidigt; *Ner & upp* tar vartannat slag uppifrån. På XY strummas alla fingrarnas toner), *Tempo* (40–240 BPM, eller tryck **Tap** i takt – två tryck räcker, fler gör tempot jämnare, en paus på två sekunder börjar om), *Notvärde* (1/4, 1/8, 1/8 triol, 1/16), *Oktaver* (1–3), *Tonlängd* (staccato–legato) och *Retrigg*. Med Retrigg av löper takten vidare och en ny ruta hakar på i takt. Med Retrigg på börjar varje ny ruta, nytt ackord eller nytt finger på XY om mönstret och takten från första tonen, direkt; toner som redan var planerade men inte hörts stryks, så det blir inga dubbelslag. Noterna planeras i ljudklockan så att takten blir stadig; MIDI (med tidsstämplar), OSC, ljudfiler och vibrato följer med. Varje ton blinkar till på sin ruta. **På XY-plattan** är varje finger/pekare en ton, med sin steglösa tonhöjd och sitt filter, och alla fingrar bildar tillsammans ett arpeggio precis som tonerna i ett ackord: mönstret (Upp, Ner, Upp & ner, Slump, Spelordning = i den ordning fingrarna kom) stegar genom fingrarnas toner över oktaverna, en i taget. Bara Strum spelar alla på varje slag. Ett finger och 1 oktav = rytmisk upprepning. Flyttar du fingret följer nästa steg med, och varje steg syns som en ring som pulserar ut från fingret.

  **Vibrato** – vickar man pekaren eller fingret fram och tillbaka (eller upp och ned) på en ruta som låter blir det ett försiktigt pitchvibrato, även på ljudfiler. Takten följer hur fort man vickar (3–8 Hz), djupet växer med hur ihärdigt man vickar upp till valt *Djup* (0–60 cent, 20 från början, 0 = av), och vibratot tonar ut när man slutar. Ett vanligt svep eller små darrningar ger inget vibrato. Ögon- och kontaktprofilerna slår av det, så att blickens mikrorörelser inte ger vibrato.

  **Stegsequencer**

  Slå på den med **Seq**-knappen i spelraden på sidorna Toner och Ackord, eller under *Instrument*. Inställningarna öppnas i en liten ruta under knappen. Knappen öppnar och stänger bara rutan (är sequencern av slås den på när rutan öppnas); överst i rutan finns brytaren **Stegsequencer** som slår av och på.

  När sequencern är på visas en rad med **4, 8, 12 eller 16 steg** mellan spelraden och rutorna. Toner och Ackord har var sitt mönster. På Toner blir det en melodi eller, med trumset och ljudeffekter, ett komp; på Ackord en ackordföljd, där stegen får ackordens färger.

  **Skriva in:** välj ett steg och spela en ruta. Det går med mus, blick, finger eller kontakt, med samma aktiveringstid och stegning som annars. Är mönstret tomt när man slår på sequencern är steg 1 redan valt.
  - *Gå vidare efter varje ruta* (på från början): en ruta per steg, och markeringen flyttar till nästa steg, så man fyller i en melodi genom att spela den. Det som redan låg i steget skrivs över.
  - Klickar man på ett steg som redan är ifyllt ändras bara det steget: rutan man spelar byter ut det som låg där, och markeringen stannar kvar (man kan prova flera toner). Ett tomt steg man klickar på fylls i som vanligt, och markeringen går vidare.
  - Med *Gå vidare* av stannar markeringen, och flera rutor kan ligga i samma steg, till exempel bastrumma och hihat. Samma ruta igen tar bort den.
  - **Paus** skrivs in som en tyst ruta, med samma regler: med *Gå vidare* på blir steget tomt och markeringen går vidare (i ett ifyllt steg man klickat på stannar den kvar), med *Gå vidare* av töms steget. **Rensa** tömmer alla steg på sidan, efter en fråga (*Fråga innan Rensa* under Stegsequencer i Inställningar; av = direkt, utan fråga).
  - **Följ tonen (Toner)** (av från början; under Stegsequencer i Inställningar och i sequencerns snabbruta): en ruta man spelar på Toner startar slingan (om den inte redan går) och flyttar hela mönstret i skalan, i stället för att låta själv. Mönstrets första ton (lägsta rutan i första ifyllda steget) är utgångspunkten: spelar man den rutan går mönstret som det skrevs, två rutor högre = två steg högre i skalan (C E G E i C-dur blir D F A F från D, och F A C A från F). Tonerna fortsätter i skalan ovanför och under rutorna. Rutan som slingan följer får en blå ram, och stegen visar tonerna som hörs. **Hold** (på från början): slingan fortsätter när man släpper rutan – en annan ruta flyttar den, samma ruta igen stoppar den. Hold av: slingan spelar bara medan man håller en ruta (håller man flera gäller den senaste, och släpper man den går slingan tillbaka till den man fortfarande håller), oavsett spelsätt. Efter stopp startar ▶ mönstret som det skrevs. Medan man skriver in (markerat steg eller *Spela in*) skrivs rutorna in som vanligt, och med trumset flyttas ingenting. Sparas med inställningarna och i Profil/preset.
  - **Töm ett steg direkt:** tryck på ett markerat, ifyllt steg en gång till så töms det, och markeringen stannar kvar (spela en ruta så fylls det igen). Ett tryck till avmarkerar. Alltså: välj → töm → avmarkera.
  - **Paus medan slingan går:** utan markerat steg tystar Paus steget som spelas just nu (närmaste steg i tid) – tryck där det ska vara tyst. Det gäller med och utan *Spela in*. Paus är grå bara när slingan står still och inget steg är valt. I stegningen med kontakt kommer Paus med efter Start/Stopp när den går att använda.

  **Läge på rutan i stegen:** varje ruta i ett steg minns också sitt läge på rutan, alltså var pekaren eller fingret var. Används *Läge på rutan* (filter, volym, vibrato, tonhöjd eller ljudmotorns egna) spelas steget med samma värde som när det skrevs in. Värdet följer pekaren så länge rutan låter efter inskrivningen, så det är där man stannar som räknas, inte kanten man gled in över. En liten stapel på stegets vänsterkant visar läget, och skärmläsare säger det i procent. Med MIDI skickas samma CC eller pitch bend strax före tonen. Steg som skrivits in med kontakt saknar läge och spelas som vanligt.
  - **Håll in ett steg och dra** för att ändra läget i efterhand: efter knappt en halv sekund visas värdet över steget; dra uppåt eller åt höger för mer, nedåt eller åt vänster för mindre (160 px = hela vägen). Alla rutor i steget får samma läge, och när man släpper hörs steget (om slingan står still). Ett vanligt tryck väljer steget som förut. Går bara när *Läge på rutan* styr något.

  **Uppspelning – och spela till:**
  - **▶ Start / ■ Stopp** spelar sidans steg om och om igen, och steget som hörs markeras.
  - **Tempo** är detsamma som arpeggiatorns, och bredvid reglaget finns en **Tap**-knapp (som arpens: tryck i takt, två tryck räcker). De två Tap-knapparna räknar tillsammans.
  - Toner och Ackord har var sin slinga med egen ▶ och **egna inställningar för antal steg, notvärde och tonlängd** (reglagen under *Stegsequencer* visar sidan man spelar på; under Inställningar den man senast spelade på). En ackordrunda i halvnoter kan alltså gå samtidigt som en melodi eller ett trumkomp i sextondelar. Tempot är gemensamt, och en slinga som startas medan den andra går hakar på i samma takt, på närmaste slag och på det steg den skulle ha varit på om båda startat samtidigt. Inställningarna per sida sparas med mönstret, också i Profil/preset (äldre presets ger båda sidorna samma).
  - Slingorna **fortsätter när man byter sida**, så man kan spela till dem: på den andra sidan, på XY eller på samma sida. Går den andra sidans slinga visas en grön knapp med dess namn (t.ex. *■ Ackord*) som stoppar den. När den är stoppad står knappen kvar som *▶ Ackord* och startar den igen, i takt med slingan som går (knappen syns när den andra sidan har steg ifyllda).
  - På XY syns Seq-knappen, med en pulserande grön prick, medan en slinga går, och där stoppar den slingorna.
  - Det man spelar till skrivs **inte** in. Att starta en slinga avmarkerar steget, och inskrivning sker bara med **● Spela in** eller i ett steg man själv valt.
  - **● Spela in** startar sidans slinga, och det man spelar hamnar på närmaste steg. **■ Stopp** avslutar också inspelningen.

  **Inställningar:**
  - *Steg*.
  - *Notvärde*: 1/1 (en takt per steg, bra för ackordföljder), 1/2, 1/4, 1/8 eller 1/16.
  - *Tempo*: samma som arpeggiatorns, så de går i takt.
  - *Tonlängd*: 10–100 % av steget.
  - *Gå vidare*.

  **Övrigt:**
  - Noterna planeras i ljudklockan, precis som arpeggiatorns.
  - MIDI (med tidsstämplar), OSC, ljudfiler och trumset följer med, och varje ruta blinkar till när den spelas.
  - Man kan spela fritt på rutorna samtidigt som sequencern går.
  - Låst läge visar bara rutorna, och sequencern fortsätter.
  - Mönstren sparas i webbläsaren (`hoverPadsSeq`) och följer med i Profil/preset.

  **Effektplatta** (avancerat) – en XY-platta, som en effektplatta för DJ:s, som styr två effekter på **allt ljud på Toner och Ackord**: det du spelar, trumseten, sequencern och line-in. Knappen **FX-platta** i spelraden öppnar plattan i en ruta under knappen (som Arp och Seq: knappen öppnar och stänger rutan, och är plattan av slås den på; av med brytaren **Effektplatta** överst i rutan). Samma reglage finns under *Instrument → Effektplatta*.
  - **För pekaren över plattan** – det räcker med hover, inget klick. Med finger eller penna gäller det medan man rör plattan. Plattan visar en prick och de två värdena.
  - **X** (vågrätt, vänster → höger) och **Y** (lodrätt, nedifrån → upp) väljs var för sig ur effektlistan: *Lågpass* (120 Hz – 20 kHz), *Högpass* (20 Hz – 8 kHz), *Bandpass* (150 Hz – 6 kHz), *Resonans (filter)*, *Drive*, *Chorus*, *Delay*, *Delaytid* (50 ms – 1 s), *Feedback (delay)* och *Reverb*. Det finns ett filter: väljs filter på både X och Y gäller X. Från början: X = Lågpass, Y = Reverb.
  - **Hold** av: när pekaren lämnar plattan går effekterna tillbaka till vila (filtret öppet, drive, chorus, delay och reverb av; delaytid och feedback stannar där de var), och ekon och efterklang klingar ut. **Hold** på: effekten stannar där pekaren lämnade plattan.
  - **Line-in**: ljudet från mikrofonen eller ljudkortets ingång spelas live – genom plattans effekter när den är på, annars direkt. *Line-in nivå* 0–200 %. Använd hörlurar: med högtalare och inbyggd mikrofon kan det tjuta. Line-in slås aldrig på av sig själv (webbläsaren frågar om mikrofonen när man slår på den).
  - Plattan har en egen effektmotor (samma effekter som ljudets, utan egen kompressor) som Toner- och Ackord-motorerna spelar in i medan den är på. Av: ljudet går direkt till slutmixen, som förut. XY-sidan har egna effekter och går förbi plattan. Valen för X, Y och Hold och om plattan är på sparas med inställningarna och i Profil/preset. I den enkla versionen finns varken plattan eller line-in.

  **Bollar som pekare** (avancerat) – 1–5 bollar som rör sig "fysiskt" över spelytan i stället för muspekaren, på Toner, Ackord och XY. Knappen **Boll** i spelraden slår på bollarna och öppnar en ruta med reglagen (av med brytaren **Boll som pekare** överst i rutan). Samma reglage finns under *Instrument → Bollar*.
  - Bollarna faller med gravitationen, studsar mot spelytans kanter och mot varandra och spelar det de rör sig över, som fingrar: rutan under en boll spelar (utan aktiveringstid), *Läge på rutan* följer bollen, harpan (Ackord, Strängar) knäpps när en boll rullar längs en sträng, och på XY är varje boll en egen röst. Bollarna har var sin färg.
  - **Ta tag och kasta**: tryck på en boll och dra – den följer med pekaren (eller fingret; med flera fingrar går det att hålla flera bollar). Släpper du i farten kastas den med den farten; står pekaren still när du släpper faller den bara. En boll som hålls knuffar undan de andra.
  - **Knuffa med hover**: för pekaren in i en boll så studsar den iväg. Pekaren är som en pinne – står den still kan en boll till och med vila på den.
  - **Antal** 1–5, **Storlek** 40–250 %, **Gravitation** 0–100 % (0 %: bollarna svävar fritt) och **Studs** 0–100 % (100 %: de tappar ingen fart mot kanterna). Mot "golvet" rullar bollarna ut och ligger sedan still.
  - **Luta enheten** (telefon, surfplatta): bollarna faller åt det håll som är nedåt, efter enhetens lutning (`deviceorientation`, vriden efter skärmens rotation). Ligger enheten platt svävar de; ju mer den lutar, desto starkare drar det, upp till *Gravitation*. iPhone och iPad frågar om lov första gången (vid ett tryck). Utan lutningssensor faller bollarna nedåt på skärmen som vanligt.
  - Bollarna fortsätter spela när en snabbruta är öppen (Effekter, Tonart, Formation, Arp …): även bakom rutan, och en boll som ligger på en ruta spelar den igen när snabbrutan öppnas (då släpps annars alla toner).
  - Medan bollarna är på spelar pekaren inte själv: ett genomskinligt lager över spelytan tar emot den, så att bara bollarna spelar. Bollarnas val sparas med inställningarna och i Profil/preset. I den enkla versionen finns inga bollar.

  **Läge på rutan** (avancerat, *Av* från början) – var på rutan pekaren är styr ljudet medan rutan låter. *Styr* väljer vad: *Filter* (mörkt → ljust, upp till fyra oktaver), *Volym* (svagt → starkt), *Vibrato* (inget → 50 cent), *Tonhöjd* (böj upp till en helton), *Voicing* (se nedan) eller ett av **ljudmotorns egna** två val, som byter namn efter vald motor: *Oscillatorer* – oscillator 2 (nivå, eller FM-djup i FM-läge) och wah (ett resonansfilter som sveper 300 Hz → 10 kHz); *Sträng* – ljushet och dämpning (handen mot strängen → full klingtid); *Resonans* – ljushet (bara grundtonen → förstärkta höga deltoner) och dämpning; *FM* – modulationsdjup (rena sinustoner → dubbelt djup) och feedback; *Wavetable* – wavetable-position och detune (med flera röster); *Röst* – vokal (u → i) och luft; *Blås* – blåstryck och andning; *Granulär* – position i källan och täthet (2–120 korn/s). Mitt på rutan är oftast som ljudet själv är. Läget räknas så här: **Rutnät och Bikupa** från rutans nederkant och uppåt, **Cirkel, Ring och Båge** från innerkanten (sidan mot mitten) och utåt, **Strängar** på sidan Toner längs strängen (lodräta: nedifrån och upp, vågräta: vänster → höger), och på sidan Ackord tvärs över strängen (lodräta: vänster → höger, vågräta: nedifrån och upp) – så harpan kan dras längs strängen samtidigt som läget tvärs över ändrar klangen. Ändringen glider mjukt, gäller varje ton för sig (även arpeggiatorns och harpans) och sätts redan vid anslaget. Med MIDI skickas samma sak: CC74 (filter), CC11 (volym), CC1 (vibrato), CC2 och CC71 (ljudmotorns två egna) eller pitch bend (upp till en helton med vanlig böjning ±2; tillbaka till mitten när inget låter). Ljudfiler och trumset påverkas inte.

  **Voicing** (bara på Ackord): läget på ackordrutan väljer voicing. Rutan delas i lika stora band, ett per voicing ackordet kan ha – nederst (innerst i Cirkel, Ring och Båge) *Grundläge*, sedan *1:a*, *2:a* (och *3:e*, för ackord med minst fyra toner) *omvändning*, *Öppen* och *Drop 2* överst. Ackordet spelas med voicingen där pekaren är när rutan börjar låta, och glider man till ett annat band medan det låter byts voicingen: toner som finns i båda ligger kvar, de andra byts. En liten marginal vid gränsen hindrar att läget fladdrar. Rutan visar voicingen som låter. Det gäller i stället för ackordets egen voicing och Slumpad voicing (baston och oktavläge gäller som vanligt), även med arpeggiatorn (takten fortsätter) och i stegsequencern, där varje steg minns sitt läge och därmed sin voicing. Med kontakt eller tangent (inget läge) spelas ackordets vanliga voicing. På Toner gör valet ingenting.

  Och **formation**: *Rutnät*, *Cirkel* (bollar i ring), *Ring* (en cirkel delad i sektorer med ett tomt hål i mitten där muspekaren kan vila), *Bikupa*, *Strängar* eller *Båge* (bollar i en eller flera halvcirklar ovanför en viloplats längst ned i mitten – alla bollar på samma båge ligger lika långt från viloplatsen; yttersta bågen först, från vänster till höger). Under formationen syns bara de reglage som gäller den: *Mellanrum* mellan rutorna i **procent av rutornas storlek** (0–300 %, 30 % från början; reglaget är **logaritmiskt**, så små mellanrum går att finjustera: mitten av reglaget är ca 17 %, 30 % ligger vid 60 % av reglaget och högsta läget är 300 %; 50 % = halva rutan, 100 % = lika stort som en ruta – formationen ser då likadan ut på mobil och stor skärm; bollar och strängar krymper inte under en minsta storlek, så på en liten yta kan mellanrummet bli mindre än valt; sparade mellanrum i px räknas om automatiskt), *Riktning* (*Lodrätt*: sida vid sida, lägsta tonen till vänster; *Vågrätt*: staplade, lägsta tonen längst ned, harpan dras från vänster till höger) och *Stränglängd* för strängarna, *Tonordning* för bikupan (bikupan väljer flest kolumner så länge bollarna blir minst 80 % av de största möjliga, så att den blir en riktig bikupa även på en smal skärm; knappar med pilar: *Vågrätt* = vänster→höger rad för rad, *Slingrande* = vänster→höger och sedan höger→vänster på nästa rad, *Lodrätt* = uppifrån och ned kolumn för kolumn), och för ringen *Mellanrum mellan sektorer* (0–75 % av sektorns bredd, hur tight de ligger – stort mellanrum ger smala kilar) och *Hålets storlek*.
- **Styrning** – hur man spelar: blick och mus, kontakt, tangentbord, joystick och ansikte, se nedan.
- **Visning** – hur appen ser ut: storlek, synlig pekare, kontrast, minskad rörelse och låst spelyta.
- **Toner** – antal toner (1–32, 12 från början), grundton, oktav och skala.
- **Ackord** – antal ackord, oktav, bas, avancerat läge (voicing), färger och ackordlistan.
- **Ljud** – presetbiblioteket och alla reglage för ljudmotorn.
- **Ut & MIDI** – ljud och/eller MIDI, MIDI-enhet, kanal och velocity. *Panik* skickar All Notes Off.
- **Profil/preset** – se nedan.

Korta val visas som knappgrupper där alla alternativ syns på en gång (grundton, skala, antal ackord, synlig pekare, storlek, stegning), av/på-val som brytare, och sifferfält har stora − och + knappar. Piltangenterna flyttar mellan valen i en knappgrupp.

Allt sparas i webbläsaren.

## Tillgänglighet och ögonstyrning

Under *Inställningar → Styrning* (hur man spelar) och *Inställningar → Visning* (hur appen ser ut). Styrning har en undermeny med symboler: **Snabbval** (färdiga profiler, första gången du öppnar fliken), **Blick & mus**, **Kontakt**, **Tangentbord** (rutornas tangenter först, sedan funktionerna), **Joystick** och **Ansikte** (i tre numrerade steg: kamera, visa på skärmen, kopplingar); den man senast använde minns appen. Varje inställning har en symbol framför namnet. **Huvudspårning och blick** (se *Styrning → Joystick*): appen läser vanliga joysticks, så huvudspårning som görs om till ett virtuellt joystick (till exempel med Opentrack och vJoy) syns där som en joystick. Alla enhetens axlar finns som källor (*Axel 1–8*, i den ordning enheten anger), med val av *Enhet* när flera är anslutna, och *Förslag: huvudspårning* som början. *Välj ruta* har *Vila innan det spelar (ms)*, så att man kan välja ruta med bara huvudet: rutan spelar först när man stannat i den. Blick som pekare fungerar som förut (rutan spelar när pekaren svävar över den). Hur en viss spårare (till exempel Tobii Eye Tracker 5) ska ställas in är **inte provat** och beror på tillverkarens aktuella program och beskrivningar, som ändras över tid. **Ögonstyrning** (under *Styrning → Blick & mus*): appen ser bara pekarrörelser, klick och tryck, så den fungerar med allt som styr pekaren – ögonstyrningsenheter, huvud- eller ansiktsmus, joystick som mus, pekskärm och vanlig mus (inte provat med någon särskild enhet). *Ögontestet* ber en titta på tre punkter utan att klicka och mäter **stadighet** (spridning) och **träffsäkerhet** (felvisning) i pixlar, om **klick** kommer in av sig själva (ögonprogram som klickar, dwell-klick) och vilka pekartyper som syns, och föreslår aktiveringstid, darrtolerans, spärrtid, träffzon, *Rutorna spelar när*, storlek och hur många rutor som ryms; förslaget tillämpas först när man trycker på *Använd förslaget*. *Rutorna spelar när* väljer mellan **svävning** och **klick eller tryck** (för ögonprogram som klickar själva, så att det inte låter när blicken bara passerar). **Träffzon** låter en blick som är lite fel räknas som på närmaste ruta. **Vila** (knapp uppe till höger, och som genväg) pausar rutorna så att man kan vila, med ögon, mus, ansikte eller kontakt; den går att klicka eller vila pekaren på i två sekunder. Profilen *Ögon – ögonprogrammet klickar* sätter det för klick. **Song** (avancerat, knapp i spelraden): en spårsequencer med ett trumspår och ett ackordspår. Man skapar mönster på 16 steg – trummönster (åtta trummor) och ackordmönster (ackord ur rutorna på sidan Ackord, som klingar till nästa ackord) – och lägger dem efter varandra i spåren, en takt per ruta, för att bygga en grund till en låt. Mönster och spår sparas automatiskt på enheten (inte i Profil/preset). Tempot delas med arpeggiatorn. **Skalor:** i den avancerade versionen finns också dorisk, frygisk, lydisk, mixolydisk, harmonisk moll och helton. **Dölj rutorna** (Ansikte → visa kameran): rutorna göms helt medan ansiktsstyrningen är på. **Kopplingar** (egen underflik, och visas även direkt under Ansikte och Joystick; *Läge på rutan* kan väljas på kopplingsraden) är en gemensam tabell där ansiktets rörelser och joystickens spakar och avtryckare (vänster och höger spak, vänster och höger avtryckare) kan styra rutor, rutval över hela omfånget, ljud och reglage; källor kan blandas. Spakarna har en justerbar dödzon och flyttar inte markeringen när en koppling använder vänster spak. **Anpassa rörelserna till dig** (under Ansikte): omfång för vridning, nick, lutning, munöppning, munnens bredd och blinkning (för hand eller med *Kalibrera rörelseomfång*, som steg för steg visar en symbol för rörelsen och mäter din största rörelse) och en dödzon; omfånget följer med i Profil/preset. *Spara kalibreringen på den här enheten* är valfritt och sparar bara några tal, ingen bild. **Visning → Skärm → Håll skärmen tänd** (Screen Wake Lock) håller skärmen vaken medan appen är startad och synlig. **Provspela:** inne i Inställningar spelar ansiktskopplingarna (rutor, rutval, ljud och reglage) på den sida man senast spelade på, Toner eller Ackord, och varje rad visar sitt värde, så man hör och ser vad en koppling gör medan man ställer in den. Ögonstyrning styr muspekaren, så allt man tittar på "hovras". Inställningarna gör att man kan titta utan att allt låter, och använda hela appen utan att klicka.

**Snabbval** – färdiga profiler att börja från:

| Profil | För vem |
|---|---|
| *Standard* | Mus och pekskärm, spelar direkt |
| *Ögon – utforska* | Första stegen, orsak och verkan: låter direkt där blicken landar, tål darr, stor pekare och stora mellanrum |
| *Ögon – spela* | Van användare: kort aktiveringstid så man hinner sikta; ögonstyrningen sköter klicken |
| *Ögon – bara titta* | Utan klick: knappar trycks genom att titta, tonen ligger kvar tills nästa ruta |
| *Kontakt* | En kontakt med automatisk stegning |

**Aktivering** (gäller pekare som *svävar* – blick eller mus utan nedtryckt knapp. Trycker eller drar man med finger eller musknapp spelar det direkt, så svep över strängarna och harpan fungerar som vanligt i alla profiler)
- *Aktiveringstid* – pekaren ska vila på rutan så här länge innan den spelar. Rutan och pekarringen fylls under tiden.
- *Darrtolerans* – pekaren får glida ut över kanten en kort stund utan att tonen släpps eller spelas om.
- *Spärrtid* – samma ruta kan inte spelas igen förrän tiden gått (mot stamning vid kanten).
- *Klicka genom att titta* – knappar, flikar, kryssrutor och profiler trycks in när pekaren vilat på dem. En gul ram och stapel visar hur länge det är kvar. Tittar man kvar på − / + fortsätter den att stega. Klick startar bara när pekaren rör sig, inte om sidan flyttar sig under en stilla pekare. Låt stå på *Av* om ögonstyrningen redan klickar åt dig.

**Visning och reglage**
- *Storlek* – Normal, Stor eller Extra stor på flikar, knappar, text och reglage (spelytan påverkas inte).
- *Synlig pekare* – en ring som följer blicken/musen och fylls medan man vilar på något.
- *Stora − och + knappar* – vid alla reglage och listor, så att allt kan ändras utan att dra eller öppna menyer. Långa reglage går från ena änden till den andra på högst ca 20 tryck.
- *Hög kontrast* (svart, vita kanter, gul markering) och *Minska rörelse*. Båda följer datorns/telefonens inställning tills man själv väljer.
- Frågor som "Ta bort?" visas i en egen ruta med stora Ja/Nej-knappar (Nej är förval) som går att använda med blicken.

**Kontakt** (under Styrning → Kontakt) och **Rutornas tangenter** (under Styrning → Tangentbord)
- Tangenterna <kbd>1</kbd>–<kbd>9</kbd>, <kbd>0</kbd> spelar rutorna 1–10 direkt (på sidan Ackord ackordruta 1–10; ruta 11 och 12 får egna tangenter under *Rutornas tangenter*); håll inne för lång ton. Flera tangenter kan hållas samtidigt, så **flera kontakter** – via ett kontaktinterface som skickar siffror – kan spela var sitt ackord. Både sifferraden och det numeriska tangentbordet fungerar, och siffrorna spelar även om preset-listan eller volymen nyss använts (listan byter inte värde).
- *Visa tangenterna på rutorna* – en liten etikett på varje ruta visar vilken tangent/kontakt som spelar den (siffran eller den inlärda tangenten).
- *Stegning med en kontakt*: rutorna markeras en i taget i vald takt (medan stegningen är på spelar pekare och finger inte rutorna, och harpan är avstängd). <kbd>Mellanslag</kbd>, <kbd>Enter</kbd>, <kbd>F1</kbd>, <kbd>F2</kbd> eller ett klick/tryck på spelytan spelar den markerade, och stegningen står still medan kontakten hålls in.
- *Två kontakter*: kontakt 1 (<kbd>Mellanslag</kbd> eller <kbd>F1</kbd>) stegar vidare, kontakt 2 (<kbd>Enter</kbd>, <kbd>F2</kbd> eller klick) spelar. F1 och F2 passar kontaktinterface som skickar funktionstangenter; webbläsarens hjälp (F1) öppnas inte medan stegningen är på.
- *Stegsequencern med kontakt*: när sequencern är på kommer, efter rutorna, också sequencerns **▶ Start / ■ Stopp** i stegningen, och knappen som stoppar eller startar den andra sidans slinga när den syns. Man trycker dem med kontakten som en ruta, så att slingor kan startas och stoppas utan pekare.
- *Lär (andra tangenter)*: när Stegning är på visas **Kontakter** med en rad för kontakt 1 och kontakt 2. Där syns vilka tangenter kontakten använder. Tryck på **Lär** och sedan på kontakten eller tangenten, så används den i stället för standardtangenterna. Det fungerar med vilket kontaktinterface som helst, oavsett vad det skickar. En tangent som redan används av den andra kontakten avvisas, <kbd>Esc</kbd> avbryter, och efter 15 sekunder utan tangent avbryts inlärningen. **Återställ till standard** ger tillbaka Mellanslag/F1 och Enter/F2. Inlärda tangenter sparas med inställningarna och följer med i Profil/preset (`switch1Key`, `switch2Key` = `KeyboardEvent.code`).
- *Tangenter för rutorna* (egen ruta, **Rutornas tangenter** under *Inställningar → Styrning → Tangentbord*): välj **Toner** eller **Ackord** (med menyns symboler; visar sidan man senast spelade på) så syns en knapp per ruta med rutans nummer, ton eller ackord och den tangent som spelar den. Tryck på knappen (**Lär**) och sedan på kontakten eller tangenten, så spelar den just den rutan i stället för siffran – t.ex. bokstäver, F-tangenter eller mellanslag från ett kontaktinterface, och även rutor efter 10 som saknar siffra. En siffra räknas lika på sifferraden och det numeriska tangentbordet. Lär sig en ruta en annan rutas siffra spelar siffran den nya rutan, och den andra visas med – (ingen tangent) tills den lärs in. En tangent som redan används av en annan ruta på samma sida avvisas, liksom Skift/Ctrl/Alt/Cmd/Tab och – när Stegning är på – kontakternas tangenter. <kbd>Esc</kbd> avbryter. *Visa tangenterna på rutorna* visar den inlärda tangenten på rutan. **Återställ till siffror** tar bort alla på den valda sidan. Toner och Ackord har var sin lista; sparas med inställningarna och i Profil/preset (`noteKeys`, `chordKeys`: JSON-listor med `KeyboardEvent.code` per ruta, tom = siffran; tangenter för rutor som inte syns när antalet minskats finns kvar).
- <kbd>Tab</kbd> flyttar mellan rutor och knappar med tydlig fokusram; <kbd>Mellanslag</kbd>/<kbd>Enter</kbd> spelar rutan som har fokus.

**Lås spelytan** – knappen *🔒 Lås* (på Toner och Ackord) gömmer flikar, ljudval och volym så att bara rutorna syns. Klicka på den, eller **vila pekaren** på den i två sekunder (knappen fylls; samma darrtolerans som nedan, och efter en upplåsning måste pekaren först ha varit utanför knappen så att det inte låses igen direkt). Lås upp genom att **hålla inne** knappen i hörnet i två sekunder, eller genom att **vila pekaren** på den i tre sekunder (för ögonstyrning och muspekarstyrning). Knappen fylls och räknar ned (*Låser upp om 3 s*). Pekaren måste först ha varit utanför knappen efter låsningen – lås-knappen sitter på samma ställe – och en blick som darrar ut över kanten en kort stund (Släppfördröjning, minst 0,3 s) avbryter inte. Ett vanligt klick eller ett klick med ögonstyrning räcker inte, och en kort blick inte heller, så spelaren hamnar inte i inställningarna av misstag. Låset finns kvar om sidan laddas om.

**Låst spelyta med ljudlista eller Profil/preset** (avancerat, *Visning → Låst spelyta*): *Visa ljudlistan när spelytan är låst* låter listan **Ljud** (på XY: *Klang*) stå kvar, och *Visa Profil/preset när spelytan är låst* låter raden **◀ Profil/preset ▶** stå kvar – också om den inte visas annars. Allt annat är dolt som vanligt. Valen sparas med inställningarna och syns inte i den enkla versionen.

**Kortkommandon** (*Inställningar → Styrning → Tangentbord*): viktiga funktioner har en tangent och en joystickknapp, som båda går att lära om (tryck på rutan och sedan på tangenten/knappen) eller ta bort med ✕; *Återställ alla* ger förvalen igen. Förval:

| Funktion | Tangent | Joystick |
|---|---|---|
| Föregående / nästa ljud (på XY: klang) | ← / → | LB / RB |
| Föregående / nästa preset (Profil/preset) | ↑ / ↓ | LT / RT |
| Sidan Toner / Ackord / XY | T / K / X | – |
| Arpeggiator på/av | A | Select |
| Sequencer: Start/Stopp, Spela in, Paus (avancerat) | S, R, P | Start |
| Volym upp / ned | + / − på numeriska tangentbordet | – |
| Tysta allt | Backsteg | – |

Kortkommandona gäller på spelsidorna, inte när en lista eller ett reglage har fokus (ljudlistan släpper fokus när man valt). En tangent eller knapp kan bara ha en uppgift: rutornas tangenter, kontakterna och kortkommandona kollar mot varandra när man lär in. Skiljetecken visas som de står på tangentbordet (svensk layout om webbläsaren inte kan tala om det). Ändringarna sparas med inställningarna.

**Joystick och spelkontroll** (USB eller Bluetooth, Gamepad API; samma sida visar om en är ansluten). Två sätt:
- **Fasta knappar:** varje knapp och spakriktning blir en "tangent" (*Knapp A*, *Joystick upp* …) som kan läras in för en funktion, för en ruta (*Rutornas tangenter*) eller som Kontakt 1/2.
- **Stega och bekräfta:** knappar som inte är inlärda flyttar en markering – spak eller styrkors – mellan rutorna och knapparna på spelsidan (flikarna Toner/Ackord/XY, spelraden, sequencerns rad), åt det håll man trycker. **A** (eller B, X, Y) spelar rutan så länge knappen hålls in, eller trycker på knappen; öppnas en snabbruta flyttar markeringen in i den, och **B** stänger den. Med stegning på (*Tillgänglighet → Kontakt*) stegar spaken i stället (framåt/bakåt) och knapparna väljer.
Ljudet måste ändå startas med ett tryck på startrutan (webbläsarna låter inte en spelkontroll starta ljud).

**Layout på telefon och surfplatta:** i spelraden krymper Volym och XY-klangerna aldrig under sitt innehåll – får inte allt plats bryts raden i stället, så att inget hamnar ovanpå något annat. Med större storlek (Stor/Extra stor) får rubriken bryta rad, och på liggande mobil ligger rubrik och spelrad då på var sin rad. Med stora −/+-knappar får XY-klangerna smalare knappar på telefon. På stående surfplatta visas Guide och Om som ikoner. Kontrollerat automatiskt på tio iPhone- och tio iPad-storlekar, stående och liggande, i alla tre storlekar, med och utan −/+-knappar och på båda språken.

Inställningarna under Styrning och Visning följer med i *Profil/preset*, så varje användare kan ha sitt eget.

Ljud i webbläsare kräver ett riktigt klick eller tangenttryck en gång innan något får låta. Den som bara använder blicken behöver därför hjälp att välja var appen ska börja en gång.

## Profil/preset

Under *Inställningar → Profil/preset* sparar du **hela uppsättningen** under ett eget namn: ljud, ackord, färger, voicing, toner, formation, mellanrum, stränglängd, ringens inställningar och utgångar. Ett klick på *Ladda* ställer tillbaka allt. *Skriv över* uppdaterar ett sparat preset med det du har nu.

Kryssa i **Visa på spelsidan** så syns dina presets också på Toner och Ackord, ovanför ljudvalet: **◀ ▶** byter till föregående/nästa (runt i en ring), och listan i mitten hoppar direkt till ett visst preset. Knapparna går att använda med blicken (*Klicka genom att titta*) och växer med *Stora − och + knappar*. Valet sparas för sig självt och påverkas inte av vilket preset du laddar. Raden syns inte när spelytan är låst.

Har du sparat presets syns de också på **startsidan**, under de fyra valen: ett klick laddar presetet och startar direkt på den spelsida du senast använde (Toner, Ackord eller XY). Utan sparade presets ser startsidan ut som vanligt.

Med *Exportera alla till fil* får du en JSON-fil med alla dina presets (bra som backup eller för att flytta dem till en annan dator/telefon); *Importera från fil* läser in dem igen.

## Ljudmotor

**Slutmix och skydd mot överstyrning:** allt ljud samlas i en slutmix innan det går till högtalarna. Det gäller båda ljudmotorerna, och via dem trumset, ljudeffekter, ljudfiler och XY.
- Varje motor har egen kompressor (−12 dB, ratio 4, attack 10 ms, release 0,3 s) och toppbegränsare (−1 dB, mjukt knä 3 dB, attack 3 ms, release 0,3 s). Tidskonstanterna är lugna med flit: med snabba värden (1–5 ms in, 0,1–0,2 s ut) ändrades nivån inom varje svängning på mörka, ihållande toner, och flera toner samtidigt (Jazz-FM, orgel, pad) lät lätt distade även med Drive av. Uppmätt med fyra toner Jazz-FM på full volym: distorsionen sjönk från ca −43 dB (toppar −27 dB) till ca −53 dB (toppar −46 dB). En ensam ton låter lika starkt som förut.
- Slutmixen har en gemensam **limiter**: −1 dBFS, ratio 20, attack 3 ms, release 0,25 s. Den behövs eftersom två motorer som spelar samtidigt annars kan gå över full nivå.
- Sist kommer ett **mjukt tak** (waveshaper): helt rakt upp till 0,9, sedan en mjuk böj. Utnivån kan aldrig bli högre än 0,968 (−0,28 dBFS), oavsett hur mycket som kommer in.
- Mätt med två motorer med stora ackord på 30 gånger full volym: toppen blir 0,968 och inget sampel når 0 dB.
- Vid vanliga nivåer är slutmixen helt neutral: limiterns automatiska nivåhöjning är bortkompenserad, så 0,25 in ger 0,25 ut.
- Normalt spel ligger kring −8 till −12 dBFS.

**Processorlast (viktigt i Safari):** Safaris ljudmotor räknar tyngre än Chromes, och med två ljudmotorer, sequencer och arpeggio kan det bli många toner samtidigt. Därför:
- **Filtret** i varje röst, och XY:s filter, uppdateras en gång per block om 128 sampel (*k-rate*) i stället för varje sampel. Annars räknas filtrets koefficienter om för varje sampel när filterkurva, LFO eller Läge på rutan styr det.
- **Oscillatorernas** detune (vibrato, böjning, Läge på rutan) uppdateras på samma sätt. FM går till frekvensen och räknas fortfarande per sampel.
- **Drive** kopplas förbi när det är av, så att den 4× översamplade waveshapern inte räknas i onödan.
- **Svansen** på en släppt ton stoppas vid cirka −61 dB (7 tidskonstanter i stället för 9).
- **Högst 32 röster per motor (12 på Android).** Blir det fler tonas de äldsta som redan släppts bort på 10 ms. Toner som hålls rörs aldrig.
- **Ljudvakten** (alltid på): märker när ljudet hackar, dvs. när ljudklockan halkar efter klockan på väggen (mätt med `getOutputTimestamp`, annars `currentTime`). Då tonas alla toner som släppts och klingat ut i mer än 0,15 s bort direkt, och taket för antalet röster sänks tillfälligt (lägst 6). Det går tillbaka med fyra röster var tredje sekund som ljudet är helt. Utan vakten blev det på svaga telefoner allt tätare hack tills svansarna tonat ut, och man fick vänta innan det gick att spela igen.
- **Ljuden ligger i nivå med varandra.** Alla 579 ljud (biblioteket och de inbyggda snabbvalen) är uppmätta med ett C-durackord genom hela ljudkedjan, hörselvägt (K-vägning, ungefär LUFS, starkaste 0,4 s). Förut skilde det ca 15 dB mellan t.ex. *Piano*, *Gitarr* och *Kontrabas* (svaga) och *Varm pad* och orgelljuden (starka), så man fick skruva på volymen när man bytte ljud. Nu dras ljud som låg mer än 2,5 dB från medianen in till högst ±3 dB från den (de behåller lite av sin karaktär) via ljudets *Nivå*, och höjningar stannar under toppnivån 0,8 så att limitern inte får mer att göra. 275 ljud justerades; snabbvalen ligger nu inom ca 7 dB. Egna sparade ljud (*Eget*) påverkas inte.
- **Strum-slag med många toner är inte starkare än ackordet.** Varje ton i ett strum-slag spelades på arpeggiotonernas nivå, så ett slag över tre oktaver (15 toner) blev mångdubbelt starkare än samma ackord på en ruta och tryckte limitern i botten (pumpade och förvrängde). Nu är tonerna svagare ju fler de är (upp till tre toner som förut).
- **Ljudet väcks efter avbrott.** Samtal, Siri eller en annan app kan sätta Safaris ljud i läget *interrupted*. Ljudet väcks nu i alla lägen utom stängt – vid nästa tryck, när appen syns igen, när fönstret får fokus och när sidan kommer tillbaka från webbläsarens cache – och ett misslyckat försök (inget tryck än) ger inget fel, utan görs om nästa gång. Allt går genom en funktion (`wakeAudio`, js/audio.js).
- **Snabb strum tappar inga toner och staplar inga svansar.** Arpeggiatorn och sequencern planerar tonerna en bit i förväg, och släppet planeras samtidigt. Taket på antalet röster räknade därför toner som inte ens hörts än som "släppta" och tonade bort dem när taket nåddes – vid snabb strum (t.ex. 240 BPM i sextondelar över tre oktaver) föll toner bort, och när ljudvakten sänkte taket blev det värre. Nu tas bara röster som verkligen släppts bort. Dessutom tonas en ton som arpeggiatorn slår an igen bort på 10 ms när den nya börjar (som en sträng som knäpps igen), i stället för att klinga ut ovanpå: ett ackord som strummas snabbt använder ungefär 10 röster i stället för taket 32. Rutan blinkar en gång per strum-slag, inte för varje ton.
- **Röster som tonas bort släpper ljudtråden direkt.** När taket på antalet röster nås (eller ljudvakten tonar bort utklingande toner) får motorerna som räknas i ljudtråden – Sträng, Resonans, FM, Wavetable, Röst, Blås och Granulär – besked att sluta räkna, och avbrutna toner (stoppad sequencer, arpens retrigg) avslutas också. Tidigare räknade de vidare utan att höras – vid en sequencer i sextondelar blev det hundratals osynliga röster som till slut fick ljudet att hacka och appen att krascha.
- **Ljudtrådens noder återanvänds.** Safari/WebKit blir långsammare för varje ljudtrådsnod som skapas, även efter att tonen är slut och noden släppts. En ackordsequencer med ett FM-ljud (åttondelar, 146 BPM) skapade flera hundra noder i minuten, och kostnaden växte stadigt (uppmätt: +50 % på två minuter) tills ljudet började hacka. Nu läggs noden i en pool när tonen är slut och nästa ton av samma slag tar den därifrån med nya inställningar (`workletNode`/`endNode` i js/synth.js, `registerPooled` i js/pm-worklet.js). Samma test: kostnaden ligger still, och FM-piano kostar ca 20 % mindre från början; under en minut med sequencern skapades bara 12 noder. Allt som styr tonhöjden (LFO, vibrato, läge) kopplas loss från noden när rösten är slut, och nodens parametrar nollställs. Motorerna skapar inte heller längre nytt minne i varje block (FM, Resonans, Wavetable, Röst, Granulär) – sådant skräp måste ljudtråden till slut städa, och det hörs som hack.
- **Android:** ljudet startas med `latencyHint: 'balanced'`, en något större buffert (några ms mer fördröjning) än den minsta, som lätt hackar på telefoner.
- **Smala röster:** varje ton byggs med så få ljudnoder som möjligt. Safari hackar när många noder skapas och kopplas på en gång, som när ett ackord, sequencern eller arpeggiot startar flera toner. Noderna för Läge på rutan skapas bara för den parameter som är vald, vibratonoden bara när vibrato är på, tremolosteget bara med tremolo, och oscillatorn själv håller reda på när tonen är slut. Orgel gick från 14 till 8 noder per ton, Elpiano från 17 till 12 och Piano från 19 till 14.
- **Ljudtrådens motorer laddas vid behov.** Sträng, Resonans, FM, Wavetable, Röst, Blås och Granulär räknas i en AudioWorklet. Modulen laddas först när ett sådant ljud väljs, så vanliga oscillatorljud (Elpiano, Orgel, pads …) spelas utan den. Safari renderar allt ljud i en egen tråd så fort en AudioWorklet finns.
- **Ljusblinket** på rutor som sequencern och arpeggiot spelar görs med Web Animations, och stegmarkeringen ändrar bara det förra och det nya steget. Tidigare tvingade varje ton fram en omräkning av sidans layout.
- **Viloläge:** en motor som varit helt tyst i 2 sekunder, med inga röster och en svans under −100 dB, kopplas bort från slutmixen. Då räknas inte dess reverb, chorus, delay och kompressorer alls. Nästa ton väcker den direkt, och det gör även trumset, ljudfiler och XY. XY-fingrar och ljudfiler som hålls håller motorn vaken.

**Felsökning av knaster:** med `?diag=` i adressen slår man av delar av ljudkedjan, så att man kan ringa in vad som hackar i en viss webbläsare. Flera delar avgränsas med kommatecken, t.ex. `?diag=norev,nocomp`, och statusraden visar vad som är avslaget.

| Del | Vad som slås av |
|---|---|
| `one` | Andra ljudmotorn: en motor för Toner och Ackord, som förr |
| `norev` | Alla reverbar |
| `nocomp` | Motorernas kompressor och limiter |
| `nomaster` | Slutmixen |
| `nochorus` | Chorus |
| `nodelay` | Delay |
| `meter` | Inget slås av: statusraden räknar ljudavbrott (när ljudklockan halkar efter klockan på väggen, det man hör som knaster) och visar ljudvaktens tak för antalet röster |

Safari följer inte önskemål om längre ljudbuffert (`latencyHint`). Bufferten är alltid 128 sampel (2,7 ms), så varje block måste bli klart inom den tiden.

Uppmätt i WebKit (offline-rendering, melodi i 1/8 och fyrklang varje sekund, två motorer): Elpiano + Varm pad gick från 2,9–3,1 s till 1,6 s per 10 s ljud (−47 %), Supersaw-lead + Stråkar från 2,6–3,0 s till 1,6 s, och Piano + Orgel från 1,46 s till 1,13 s.

**Toner och Ackord har var sitt ljud.** Varje sida har en egen ljudmotor med egna effekter, så att en ackordrunda med pad kan gå i stegsequencern medan man spelar melodi med elpiano på Toner. Listan *Ljud* i spelraden visar och byter ljudet för sidan man spelar på. Under *Inställningar → Ljud* väljer man överst vilket av de två (Toner eller Ackord) man ändrar. Det följer med sidan man senast spelade på. Båda ljuden sparas (`hoverPadsSynth` och `hoverPadsSynthChords`) och följer med i Profil/preset. Äldre presets, med ett ljud, ger samma ljud på båda sidorna. XY har som förut sin egen klang. Ljudfiler och trumset hör till Toner.

Välj ett färdigt **preset** i listan *Ljud* – tio oscillatorljud (Elpiano, Varm pad, Supersaw-lead, Bas, Orgel, Pluck, Stråkar, Mässing, Kör och Marimba) och fem ljud från varje annan motor. Överst i listan står **Eget**, som öppnar *Inställningar → Ljud* för sidan man spelar på; där väljer man bland alla färdiga ljud eller skruvar själv. **Basljuden** (Bas, Kontrabas och kategorierna Bas, Strängbas, FM-bas och Vågbas i biblioteket, bl.a. Slapbas FM och Reesebas) klingar en oktav under rutornas toner – reglaget **Oktav** under *Motor* (−2 till +2) flyttar vilket ljud som helst, utan att rutornas tonnamn eller MIDI ändras.

Under **Inställningar → Ljud** kan man skruva själv:

- **Motor:** *Oscillatorer* (klassisk subtraktiv syntes och enkel FM, allt nedan), **Sträng** och **Resonans** (fysisk modell), **FM**, **Wavetable**, **Röst** (formantsyntes), **Blås** (flöjt och klarinett) eller **Granulär** (korn ur kör, stråkar, glas och naturljud), se nedan.
- **Oscillator 1:** åtta vågformer (sinus, triangel, fyrkant, sågtand, puls, varm, orgel, röst), unison upp till 7 röster med detune och stereobredd.
- **Oscillator 2:** blandas in eller frekvensmodulerar osc 1 (FM), transponering, fininställning, brus.
- **Filter:** lågpass/högpass/bandpass med resonans och egen envelope.
- **Volymkurva:** attack, decay, sustain, release.
- **LFO:** vibrato, filter-wah eller tremolo.
- **Effekter:** drive, chorus, delay och reverb. Delayn kan **synkas till tempot** (*Synk*: 1/2, 1/4 punkterad, 1/4, 1/8 punkterad, 1/8, 1/8 triol, 1/16) – då följer ekot arpens och sequencerns tempo, också när det ändras med reglaget eller Tap, och *Delaytid* gråas ut. *Av* = fri tid i ms som förut.
- **Post-filter** (sist under Effekter, och i snabbrutan Effekter): *Lågpass*, *Högpass* eller *Bandpass* med *Frekvens* (20 Hz–20 kHz) och *Q* (0,1–20; 0,7 = rakt, högre = tydlig topp vid frekvensen). *Placering*: *Efter delay och reverb* (förval: sist i kedjan, så det filtrerar också ekon och reverb, som ett DJ-filter) eller *Före delay och reverb* (efter drive och chorus: ekon och reverb får det filtrerade ljudet men klingar själva ofiltrerat). *Av* från början (då går ljudet förbi filtret helt). Webbläsarens låg- och högpass tar Q i dB, så värdet räknas om – reglaget betyder samma sak för alla tre typerna. Sparas med ljudet (Eget, Profil/preset) och finns också bland XY-plattans effekter. Trumseten går inte genom det.

**Fysisk modell:** i stället för att forma vågformer räknar motorn ut hur en riktig sträng eller kropp svänger, så klangen beter sig naturligt över hela registret.
- *Sträng* – en räknad sträng (Karplus–Strong) som kan **knäppas**, **slås** (som en pianohammare) eller **strykas med stråke** (klingar så länge tonen hålls).
- *Resonans* – en kropp som slås an, med verkliga deltonsförhållanden: **marimba, vibrafon, glas, klocka, trumma** eller **metallstav**.
- Reglage: *Klingtid* (hur länge den ringer), *Ljushet* (mörk/mjuk eller ljus/hård), *Anslagspunkt* (vid kanten = tunnare, mitten = rundare).
- Filter, volymkurva, LFO, vibrato och alla effekter fungerar som vanligt. Modellerna räknas i ljudtråden (AudioWorklet) och stängs av när de tystnat.

**FM-motorn:** fyra sinusoperatorer, som på klassiska FM-syntar. Varje operator har ett *förhållande* till grundtonen (0,5×–16×), en *nivå* och en egen kurva (*attack, decay, sustain*). **Algoritmen** (1–8) bestämmer vilka operatorer som hörs och vilka som i stället modulerar andra – från en lång kedja (4→3→2→1, mycket övertoner) till fyra bärare som blandas (orgel). Rubriken på varje operator visar vad den gör i den valda algoritmen (*hörs* eller *→ modulerar 1*). *Feedback* låter operator 4 modulera sig själv (sågtandslikt, vid högt värde brus), *Detune* stämmer operatorerna en aning isär. Moduleringen minskar en aning uppåt i registret och växer med anslagets styrka, som på riktiga FM-syntar. Allt räknas sampel för sampel i ljudtråden. Filter, LFO, vibrato och effekterna fungerar som vanligt; i FM-ljuden står volymkurvan öppen och operatorernas kurvor formar ljudet.

**Wavetable:** en oscillator som glider mellan åtta vågformer i en *tabell*: **Grund** (sinus → triangel → sågtand → fyrkant), **Puls** (pulsbredd 50 % → 4 %), **Vokal** (u → o → a → e → i), **Orgel** (dragstänger som dras ut en efter en), **Synk** (hårdsynk), **Veck** (allt mer veckad sinus), **Glas** (glesa höga övertoner) och **Digital**. *Position* är var i tabellen tonen börjar, *Rörelse* och *Rörelsetid* flyttar positionen under tonen (t.ex. ett svep från mörkt till ljust), *Svängning* och *Takt* låter den pendla, och *Unison* och *Detune* ger flera lätt ostämda röster spridda i stereo. Tabellerna byggs med bara de övertoner som ryms i varje tonläge, så att höga toner inte får vikningsdistorsion, och förbereds när ljudet väljs. Allt räknas i ljudtråden; filter, volymkurva, LFO, vibrato och effekter fungerar som vanligt. Resonans har också fått sex nya kroppar: *Kalimba, Klangskål, Steelpan, Gong, Trä* och *Tabla*.

**Röst:** formantsyntes – en röstkälla (stämbanden: ett pulståg med alla övertoner, utan vikningsdistorsion, plus luft som pulserar i takt) går genom fem formanter, munhålans resonanser, som bestämmer vokalen. *Röstläge* (Bas, Tenor, Alt, Sopran, Barn) väljer uppmätta formantvärden för varje röst. *Vokal* glider steglöst u → o → a → e → i, och *Vokalglidning* och *Takt* låter vokalen vandra av sig själv (från långsamt svepande till "pratande"). *Luft* blandar in andning (allt luft = viskning), *Sångvibrato* kommer in en liten stund efter anslaget, som hos en sångare, och *Röster* (1 = solo, 2–6 = kör) med *Detune* ger en kör där varje röst har egen stämning, eget vibrato och små ojämnheter, spridda i stereo. Höga toner jämnas ut i nivå.

**Blås:** *Instrument* väljer **Flöjt** – en ren ton med några övertoner (fler ju hårdare och ljusare man blåser) och luft som resonerar i ett rör stämt till tonen; i början hörs ett kort "tju" av luft innan tonen tagit sig – eller **Rörblad (klarinett)**, en fysisk modell (vågledare): ett rörblad mot munstycket och ett rör som är slutet i ena änden, därför mest udda övertoner och en mörk, ihålig klang, och tonen byggs upp av sig själv när man börjar blåsa. *Blåstryck* (svagt och luftigt → starkt och ljust), *Andning* (hur mycket luft som hörs), *Ljushet*, *Vibrato* och *Anblåsning* (hur snabbt tonen tar sig). Tonhöjden är uppmätt och rätt över hela registret.

**Granulär:** ljudet byggs av många korta *korn* (10–500 ms) ur en ljudkälla, vart och ett med mjuk in- och uttoning, från lite olika ställen i källan och på slumpad plats i stereo. *Källa*: **Kör** (en kör som sjunger u → i genom källan, så *Position* väljer vokal), **Stråkar**, **Glas**, **Vind**, **Regn**, **Bäck**, **Fåglar** och **Glitter** – alla räknas fram i appen (inga ljudfiler) och följer tangenten (texturerna blir ljusare och snabbare uppåt). *Position* (var i källan), *Vandring* (positionen flyttar sig framåt eller bakåt medan tonen låter), *Spridning*, *Kornstorlek*, *Täthet* (korn per sekund), *Tonslump* och *Stereobredd*. Täta, långa korn ger en jämn matta; glesa, korta ger gnistor och prassel. Källan byggs när ljudet väljs.

Alla tre räknas i ljudtråden och fungerar med filter, volymkurva, LFO, vibrato, effekter, arpeggiator och **Läge på rutan**: med ljudmotorns egna val glider Röst mellan vokalerna (eller luften), Blås från svag till stark blåsning (eller andningen) och Granulär mellan ställen i källan (eller tätheten) när pekaren rör sig över rutan.

**Vocoder:** tonerna du spelar är *bärvågen*, och mikrofonen (eller line-in) formar dem – tala eller sjung medan du spelar, så "pratar" tonerna eller ackorden. Bärvågen byggs med **Oscillator 1 och 2** (välj vågform för var och en och blanda med *Nivå*, eller låt oscillator 2 frekvensmodulera) och **Brus**; filter, volymkurva, LFO och effekterna fungerar som vanligt. Både bärvågen och mikrofonen delas i lika många frekvensband (110 Hz – 7,6 kHz). I varje band följer en kuvertföljare mikrofonens styrka och styr bärvågens volym i samma band. *Band* (8–32; fler = tydligare tal), *Mikrofonnivå*, *Release* (hur snabbt banden följer rösten: kort = tydligt och hackigt, långt = mjukt), *Formant* (flyttar bärvågens band ±12 halvtoner: mörkare eller ljusare röst) och *Sibilans* (mikrofonens s- och t-ljud blandas in, men bara medan tonerna låter). Utan ton är vocodern tyst, och utan ljud i mikrofonen likaså. Webbläsaren frågar om mikrofonen när man väljer ett vocoderljud; den stängs när man byter ljud. Använd hörlurar. Fem färdiga ljud: *Vocoder*, *Robotröst*, *Vocoderkör*, *Viskvocoder* och *Mörk vocoder* (i snabbvalet under Vocoder, inte i startguiden). Nivån är uppmätt: med brus på ca −23 dBFS i mikrofonen låter en ton ungefär lika starkt som utan vocoder.

**Presetbibliotek:** under *Inställningar → Ljud → Färdiga ljud* finns **565 ljud – 100 för var och en av de fem första motorerna**, i 10 kategorier med 10 ljud var, **20 var för Röst, Blås och Granulär** (två kategorier) och **5 för Vocoder**. Välj motor (*Alla, Oscillatorer, Sträng, Resonans, FM, Wavetable, Röst, Blås, Granulär, Vocoder*) och kategori, eller **sök** på namn i alla:
- **Oscillatorer:** klaviatur, pad, lead, bas, pluck, klockor, orgel, stråk & blås, atmosfär, retro & chip.
- **Sträng:** akustisk gitarr, elgitarr, strängbas, harpa och lyra, asiatiska strängar (koto, guzheng, shamisen, erhu …), folk och lutor (banjo, mandolin, nyckelharpa …), slagna strängar (hackbräde, cimbalom, klavikord …), stråkar, pizzicato och ambienta strängar.
- **Resonans:** marimba och xylofon, vibrafon, kyrk- och handklockor, glas, metall och speldosor, kalimba, trummor och trä (tabla, djembe, slitstrumma …), steelpan, gonggar och klangskålar, och ambienta klanger.
- **FM:** piano, klockor, stavspel och glas, bas, mässing och träblås, mattor och röster, lead och pop, orgel, knäppt, och atmosfär och slagverk.
- **Wavetable:** mattor, lead, bas, plock och keys, röster och vokaler, rörliga ljud, synk och aggressiva, klockor och glas, orgel, och atmosfär.
- **Röst:** sångröster (solo i alla röstlägen, blandad kör, mans-, dam- och barnkör, gregoriansk kör) och röstsynt (vokalglid, pratande synt, wah-röst, nynnande, viskning, rymdkör, röstmatta …).
- **Blås:** flöjter (tvärflöjt, panflöjt, blockflöjt, ocarina, shakuhachi, bambuflöjt, flaskblås …) och rörblad (klarinetter från mörk chalumeau till skarp skalmeja).
- **Granulär:** kornmoln (körmoln, frusen kör, vandrande kör, stråkmoln, glasmoln, kristallstoft …) och natur och texturer (vind, storm, regn, bäck, bubblor, fågelsång, skogsfåglar, glitter- och stjärnstoft).

Ett klick laddar in ljudet i *Eget* och provspelar det; presetmenyn visar då t.ex. *Eget: Harpa*. Nivåerna är uppmätta så att alla ljud ligger ungefär lika starkt (reglaget **Nivå** under *Volymkurva* finjusterar varje ljud). **Snabbvalet** (listan *Ljud* i spelraden, och ljudsteget i startguiden) visar **fem ljud från varje motor** (tio för *Oscillatorer*), i grupper: *Oscillatorer* (Elpiano, Varm pad, Supersaw-lead, Bas, Orgel, Pluck, Stråkar, Dragspel, Kör, Klocka), *Sträng* (Gitarr, Piano, Elgitarr, Kontrabas, Sitar), *Resonans* (Marimbaträ, Vibrafonstav, Tumkalimba, Trinidadpan, Klangskål), *FM* (Klassiskt FM-piano, FM-klocka, Slapbas FM, FM-brass, Jazz-FM), *Wavetable* (Morfmatta, Synklead, Reesebas, Vågpiano, Vokalsvep), *Röst* (Blandad kör, Altsolo, Nynnande, Vokalglid, Rymdkör), *Blås* (Tvärflöjt, Panflöjt, Ocarina, Konsertklarinett, Shakuhachi) och *Granulär* (Körmoln, Stråkmoln, Regn, Bäck, Fågelsång). Ett äldre snabbval som inte längre står i listan (t.ex. i ett sparat preset) visas som *Eget: namnet*. Trumseten (sidan Toner) är oförändrade.

Ändrar du ett reglage blir ljudet *Eget (ändrat)*. *Återställ* går tillbaka, *Slumpa ljud* hittar på något nytt. Överst på fliken *Ljud* syns vilket ljud som är valt (t.ex. *Piano (ändrat)*), och under *Skruva själv* visas bara reglagen för den valda motorn – välj *Oscillatorer*, *Sträng*, *Resonans* eller *FM* med knapparna under *Motor*.
Uppladdade ljudfiler går också genom effekterna.

## App (PWA), mobil och iPad

Hover Pads är en installerbar webbapp som fungerar **offline** efter första besöket.

- **iPhone/iPad:** öppna sidan i Safari → *Dela* → *Lägg till på hemskärmen*. Appen öppnas i helskärm utan webbläsarlist.
- **Android:** Chrome → menyn ⋮ → *Installera app* (eller *Lägg till på startskärmen*).
- **Chrome och Edge på dator:** tryck på *Installera* uppe till höger (eller installera-ikonen i adressfältet).
- **Mac med Safari:** *Arkiv → Lägg till i Dock*.
- Startrutan har en knapp **Installera som app**. I Chrome, Edge och på Android öppnar den webbläsarens egen installation; i Safari (iPhone, iPad, Mac) och andra webbläsare, där sidan inte själv kan installera, visar den hur man gör i just den webbläsaren (t.ex. *Dela → Lägg till på hemskärmen*). Knappen syns inte när appen redan körs installerad.
- Samma beskrivning finns i Om-rutan (*Om* uppe till höger), som också säger till om appen redan körs installerad.
- När du är uppkopplad hämtas alltid senaste versionen; offline används den sparade.
- Fastnar något kan felet visas direkt på skärmen (på startrutan eller längst ner) – skicka gärna texten om det händer.

**Låser man telefonen** eller lägger appen i bakgrunden tystnar allt: sequencerns slingor stoppas, rutor, arpeggio och XY släpps, MIDI får All Notes Off och ljudet pausas. Det väcks igen när appen syns. Det gäller också när man byter flik i webbläsaren.

På pekskärmar ryms hela sidan på skärmen och scrollar inte – rutorna krymper för att få plats i alla formationer, stående som liggande. Bara fliken *Inställningar* scrollar inuti sig själv. På en dator kan samma läge slås på med `?fast` i adressen.

**Liggande läge på surfplatta** (iPad): rubriken och spelraden blir tätare och ryms på var sin rad, och statusraden längst ned göms. På skärmar upp till 1100 px breda visas XY-klangerna som ikoner. **Stående iPad** (601–900 px bred) döljer rubriken *Hover Pads*, så att flikarna, Lås och MIDI-status ryms på en rad.

**Mobil i liggande läge, minst 700 px bred** (t.ex. iPhone 13–16): flikarna och spelraden delar en enda rad högst upp, med bara ikoner. Logga, MIDI-status och orden *Lås*, *Volym*, *Arp* och *Seq* göms, men namnen finns kvar för skärmläsare. Rutorna får då all höjd som blir över. Smalare telefoner (t.ex. iPhone SE) har två rader.

**Mobil i liggande läge** (skärmhöjd högst 500 px): rubriken och spelraden ligger på var sin smal rad, och statusraden längst ned göms, så att höjden går till rutorna. På XY visas klangknapparna bara som ikoner. På smala telefoner, till exempel iPhone SE, visas även flikarna bara som ikoner och MIDI-statusen göms. Namnen finns kvar för skärmläsare och som verktygstips.

## MIDI

Web MIDI fungerar i Chrome, Edge och Firefox (inte Safari) och kräver https eller localhost.
På Mac kan du skicka till t.ex. Logic/Ableton via en virtuell port: *Ljud-MIDI-konfiguration → MIDI-studio → IAC-drivrutin → "Enheten är online"*.

## OSC

Under *Inställningar → Ut, MIDI & OSC* kan appen skicka **OSC** (Open Sound Control) till t.ex. Max, Pure Data, TouchDesigner, QLab, Ableton (via Max for Live) eller SuperCollider.

Webbläsare får inte skicka UDP, så det behövs en liten brygga på datorn. Den finns i `tools/osc-bridge.mjs` och kräver bara Node 18 eller senare:

```
node tools/osc-bridge.mjs
```

Bryggan tar emot från appen på `ws://localhost:8765` och skickar vidare som vanlig OSC/UDP till `127.0.0.1:9000`. Kryssa i **OSC** under *Utgång*; statusen visar *Ansluten*, och appen återansluter av sig själv om bryggan startas om. *Skicka test* skickar `/hoverpads/test "hej"`.

Val: `--port 7000` (UDP-port), `--host 192.168.1.20` (annan dator), `--ws 8765` (WebSocket-port), `--verbose` (skriv ut varje meddelande), `--lan` (låt andra enheter i nätverket, t.ex. en iPad, ansluta – annars bara den här datorn).

**Safari:** Safari stoppar anslutningen från den publicerade https-sidan. Bryggan serverar därför också själva appen – öppna `http://localhost:8765` så fungerar OSC även i Safari. Chrome, Edge och Firefox fungerar från båda.

Meddelanden (prefixet `/hoverpads` kan ändras):

| Adress | Argument |
|---|---|
| `/hoverpads/note` | ton (MIDI-nummer, int), styrka (int, 0 = släpp) |
| `/hoverpads/pad` | sida (`notes`/`chords`), ruta (1–), 1 = på / 0 = av |
| `/hoverpads/chord` | ackordnamn (t.ex. `C/E`), ruta – när en ackordruta slås an |
| `/hoverpads/vibrato` | sida, ruta, djup i cent (float) |
| `/hoverpads/xy` | pekare (id), x (0–1, float), y (0–1, float, 0 = nederkant), 1 = på / 0 = av |
| `/hoverpads/test` | `"hej"` |

Styrkan är samma som *Velocity* under MIDI. Harpans toner skickas som `/note`.

## Köra lokalt

```bash
python3 -m http.server 8080
```

Öppna sedan http://localhost:8080. Lokalt används ingen offline-cache (så att ändringar syns direkt); lägg till `?pwa` i adressen för att prova service workern.

Kameran (ansiktsstyrning) fungerar bara på `localhost` eller `https`. För att prova på en telefon: lägg ut appen (t.ex. på GitHub Pages) eller använd en https-tunnel.

## Kontrollera

Två kontroller finns i `tools/` och körs också automatiskt på GitHub vid varje ändring (`.github/workflows/check.yml`):

```bash
python3 tools/check.py          # snabb: syntax, offlinelistan, versionen, id:n, symboler och översättningen
node tools/smoke-test.cjs       # webbläsartest (kräver: npm i playwright && npx playwright install chromium)
```

`check.py` fångar sådant som annars bara märks hos användarna: en fil som index.html laddar men som saknas i service workerns offlinelista (appen blir ofullständig offline), en fil i listan som inte finns (hela offlineinstallationen misslyckas då), att versionen i `sw.js` och `?v=` i `index.html` skiljer (användare får gamla filer), dubbla id:n, symboler som inte finns och dubbla nycklar i den engelska översättningen. `smoke-test.cjs` startar appen i en riktig Chromium, öppnar alla flikar, och kontrollerar att den startar även när sparade inställningar är trasiga (ogiltig JSON, fel form) eller lagringen är full eller nekad, att alla inställningar följer med i ett preset och att engelska fungerar. Kör `python3 tools/bump_version.py` före varje release.

## Driftsäkerhet och processorkraft

- **Lagring:** trasiga sparade inställningar hindrar aldrig appen från att starta (de ignoreras). Är lagringen full eller nekad (privat läge, blockerade kakor) fungerar appen ändå, men kommer inte ihåg något (`js/i18n.js`, överst).
- **Offline:** alla filer står i offlinelistan i `sw.js`. Ansiktsmodellen (cirka 19 MB) hämtas första gången kameran slås på och sparas då.
- **Processor:** i vila tar appen under 1 % av en processorkärna. Kameran är det som kostar: att läsa ansiktet körs bara när en koppling använder det, när kamera- och kalibreringsvyn syns eller medan en kalibrering pågår (kameran kan vara på för att visa bilden utan att kosta något), högst cirka 30 gånger i sekunden, och bara cirka 10 gånger i sekunden medan inget ansikte syns. Tungan mäts i bilden bara när något använder den. Spårningen har ett valfritt skydd för långsamma enheter (`busyFactor` i `js/face/engine.js`, av som standard).

## Filer

- `index.html` – sidan
- `js/i18n.js` – engelsk översättning (ordlista, mönster och språkval); laddas först
- `manifest.webmanifest`, `manifest-en.webmanifest`, `sw.js` – PWA: appinformation och offline-cache. Kör `python3 tools/bump_version.py` före varje ny version (höjer cacheversionen och `?v=` på filerna så att telefoner hämtar det nya)
- **Om en fil inte kommer fram** (nätet sviktar, eller appen uppdateras mitt i en laddning) laddar sidan om sig själv en gång. Hjälper inte det står det *Fel: kunde inte hämta … – ladda om sidan*. Offline-cachen försöker hämta en fil två gånger och tar annars en äldre sparad kopia, innan den ger upp.
- `app.js` – ersättning för gamla cachade sidor: laddar om dem till den nya versionen
- `css/style.css` – utseende
- `icons/` – appikoner (skapas med `python3 tools/make_icons.py icons`) , TFH Sensorys logga `tfh-logo.png` och QR-koden `qr-app.svg` (skapas med `tools/make_qr.py`)
- `js/synth.js` – ljudmotorn (Web Audio), reglagen och de tio snabbpreseten
- `js/sound-library.js` – presetbiblioteket: 110 klassiska ljud (och samlar ihop FM-ljuden)
- `js/fm-library.js` – 100 ljud för FM-motorn (urval ur recept per instrumentfamilj)
- `js/pm-library.js` – 100 ljud för Sträng och 100 för Resonans
- `js/wt-library.js` – 100 ljud för Wavetable
- `js/vwg-library.js` – 20 ljud var för Röst, Blås och Granulär
- `js/lib-levels.js` – uppmätt nivå per ljud i biblioteken, och en hörselvägd nivåjustering för alla ljud (`LIB_TRIM`)
- `js/pm-worklet.js` – motorer i ljudtråden: sträng (Karplus–Strong), resonanskropp, FM-motorn (fyra operatorer), vågtabell, röst (formantsyntes), blås (klarinett som vågledare, flöjt) granulär (med framräknade källor), korn ur XY:s inspelning och mikrofoninspelning
- `js/layout.js` – formationerna (cirkel, ring, bikupa, strängar)
- `js/core.js` – grunddata: tonnamn, skalor, ackordtyper, färger, referenser till reglagen
- `js/audio.js` – ljud- och MIDI-utgång
- `js/osc.js` – OSC-utgång: kodar OSC-paket och skickar dem till bryggan
- `tools/osc-bridge.mjs` – OSC-bryggan (WebSocket → UDP), serverar också appen lokalt
- `tools/check.py` och `tools/smoke-test.cjs` – kontrollerna (se Kontrollera ovan)
- `js/arp.js` – arpeggiatorn: tonpool, mönster och planering i ljudklockan
- `js/seq.js` – stegsequencern: mönster, steg, notvärde och tonlängd per sida, inskrivning, inspelning och uppspelning i ljudklockan (en klocka per sida, samma tempo)
- `js/xy.js` – XY-plattan: en oscillator per pekare, glödande spår
- `js/micrec.js` – inspelning från mikrofonen (gemensam): klipper tystnad, normaliserar, sparar i IndexedDB
- `js/xyfx.js` – XY: egen effektmotor (samma effekter som rutornas) och Effekter-knappen
- `js/xyrec.js` – XY: inspelning och granulär uppspelning (vågform)
- `js/padrec.js` – Toner: inspelningsläget (en inspelning per ruta) och rutornas sparade ljudfiler
- `js/vibrato.js` – känner av vickning fram och tillbaka och gör om den till vibrato
- `js/position.js` – Läge på rutan: pekarens läge på rutan (per formation) styr filter, volym, vibrato eller tonhöjd, och MIDI CC/pitch bend
- `js/pads.js` – spela/släppa rutor, mus, ögonstyrning och pekskärm (aktiveringstid, darrtolerans, spärrtid)
- `js/notes.js` – sidan Toner
- `js/chords.js` – sidan Ackord: ackord, voicing, färger, harpa och högerklicksmeny
- `js/sound.js` – ljudreglagen och presetbiblioteket i Inställningar
- `js/view.js` – flikar, underflikar och formationer
- `js/controls.js` – knappgrupper i stället för korta listor (grundton, skala, antal ackord, pekare, storlek, stegning)
- `js/access.js` – tillgänglighet: profiler, synlig pekare, klicka genom att titta, − / + knappar, lås, stegning och tangentbord
- `js/settings.js` – sparade inställningar
- `js/user-presets.js` – Profil/preset (spara/ladda/exportera)
- `js/drums.js` – Trumseten: syntetiserade trumljud och fem set
- `js/fx.js` – Ljudeffekterna: Disco, Reggae & dub och Tecknat & lek (syntetiserade, med dubeko)
- `js/wizard.js` – Startguiden och ackordmallarna (funktionsanalys utifrån tonarten)
- `js/quick.js` – snabbknapparna Formation, Tonart, Styrning, Effekter och Verktyg-menyn i spelraden
- `js/shortcuts.js` – kortkommandon (tangent och joystick per funktion) och Funktioner under Styrning → Tangentbord
- `js/gamepad.js` – joystick och spelkontroll: knappar som tangenter, stega och bekräfta
- `js/pwa.js` – service worker och Installera-knapp
- `js/main.js` – uppstart
