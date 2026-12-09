// Frågetecken vid varje grupp i Inställningar: ett klick öppnar en längre förklaring av gruppen.
// De längre hjälptexter som redan stod i grupperna flyttas hit (de har egna översättningar), under den nya texten.
// Texterna finns på svenska (sv) och engelska (en). Nyckel: fieldsetets id, eller rubrikens text om det saknas id.
const HELP = {
  'formation-set': {
    sv: 'Formationen bestämmer hur rutorna ligger: rutnät, bikupa, cirkel, ring, båge eller strängar. Rutnät och bikupa är lättast att pricka. Cirkel, ring och båge passar när man vill nå alla rutor från en punkt (till exempel med huvud eller blick), och strängar liknar en harpa eller gitarr: man drar över dem. Samma formation gäller på Toner och Ackord.',
    en: 'The formation decides how the pads are laid out: grid, honeycomb, circle, ring, arc or strings. Grid and honeycomb are the easiest to hit. Circle, ring and arc suit reaching every pad from one point (for example with your head or gaze), and strings feel like a harp or guitar: you sweep across them. The same formation is used on Notes and Chords.',
  },
  'play-mode-set': {
    sv: 'Spelsättet bestämmer vad som får en ruta att låta. Vid <strong>svävning</strong> låter rutan så fort pekaren går över den – bra med mus, ögon och huvud. Vid <strong>klick eller tryck</strong> låter den bara när du trycker, vilket passar om pekaren ofta passerar rutor utan att du vill spela. Man kan också välja hur länge en ton hålls (tills man lämnar rutan, eller en fast tid) och om rutan ska ha en tydlig markering.',
    en: 'The play mode decides what makes a pad sound. With <strong>hover</strong> a pad sounds as soon as the pointer moves over it – good with a mouse, eyes and head. With <strong>click or tap</strong> it only sounds when you press, which suits a pointer that often passes pads you do not want to play. You can also choose how long a note is held (until you leave the pad, or a fixed time) and whether pads get a clear marking.',
  },
  'notes-set': {
    sv: 'Här väljer du vad rutorna på sidan Toner spelar: <strong>Toner</strong> (en ton per ruta i vald tonart och skala), ett <strong>Trumset</strong> (varje ruta är en trumma) eller <strong>Ljudeffekter</strong> (varje ruta är en hel effekt som siren, laser eller boing). Trumset och ljudeffekter har var sin lista med set. Med toner väljer du grundton, oktav och skala: dur och moll, pentatonisk, blues och kromatisk – och i den avancerade versionen också dorisk, frygisk, lydisk, mixolydisk, harmonisk moll och helton. Antal rutor bestämmer hur många toner (eller trummor) som ryms.',
    en: 'Here you choose what the pads on the Notes page play: <strong>Notes</strong> (one note per pad in the chosen key and scale), a <strong>Drum kit</strong> (each pad is a drum) or <strong>Sound effects</strong> (each pad is a whole effect such as a siren, laser or boing). Drum kits and sound effects each have their own list of sets. With notes you pick the root, octave and scale: major and minor, pentatonic, blues and chromatic – and in the advanced version also Dorian, Phrygian, Lydian, Mixolydian, harmonic minor and whole tone. The number of pads decides how many notes (or drums) there is room for.',
  },
  'chord-settings': {
    sv: 'På sidan Ackord spelar varje ruta ett helt ackord. Du väljer antal rutor (2–12) och ackord för varje ruta, kan välja färdiga ackordföljder, och sätta färg på ackorden – till exempel Boomwhackers-färger. <strong>Bas</strong> lägger grundtonen under ackordet. <strong>Voicing</strong> är hur tonerna ligger (grundläge, omvändningar, öppet) och finns i den avancerade versionen. Högerklicka på en ruta på Ackord-sidan för att byta dess ackord direkt. Ackorden flyttas med när du byter tonart.',
    en: 'On the Chords page each pad plays a whole chord. You choose the number of pads (2–12) and the chord for each pad, can pick ready-made chord progressions, and colour the chords – for example in Boomwhackers colours. <strong>Bass</strong> adds the root note under the chord. <strong>Voicing</strong> is how the notes are arranged (root position, inversions, open) and is part of the advanced version. Right-click a pad on the Chords page to change its chord directly. The chords move along when you change key.',
  },
  'arp-set': {
    sv: 'Arpeggiatorn spelar tonerna i ett ackord eller flera rutor en i taget, i jämn takt, så länge du håller kvar pekaren. Du väljer tempo, notvärde (hur långa stegen är), i vilken ordning tonerna spelas (upp, ner, upp och ner, slump) och hur många oktaver den sträcker sig. <strong>Gate</strong> är hur länge varje ton klingar inom sitt steg och <strong>Retrigg</strong> om den startar om när du flyttar till en ny ruta. Tempot delas med stegsequencern och Song.',
    en: 'The arpeggiator plays the notes of a chord, or of several pads, one at a time in an even rhythm for as long as you keep the pointer there. You choose the tempo, note value (how long the steps are), the order the notes are played in (up, down, up and down, random) and how many octaves it spans. <strong>Gate</strong> is how long each note rings within its step and <strong>Retrigger</strong> whether it restarts when you move to a new pad. The tempo is shared with the step sequencer and Song.',
  },
  'seq-set': {
    sv: 'Stegsequencern är en rad med 4–16 steg som spelar upp rutor i loop. Välj ett steg och spela en ruta för att skriva in den (med mus, blick, finger eller kontakt). Paus skrivs in som en tyst ruta. Toner och Ackord har var sitt mönster, antal steg, notvärde och tonlängd, så en ackordsslinga kan gå samtidigt som en melodi. <strong>Följ tonen</strong> flyttar melodin i skalan efter den ruta du spelar, så en enda ruta kan transponera hela slingan. Tempot delas med arpeggiatorn.',
    en: 'The step sequencer is a row of 4–16 steps that plays pads back in a loop. Select a step and play a pad to write it in (with a mouse, gaze, finger or switch). A rest is written as a silent pad. Notes and Chords each have their own pattern, number of steps, note value and note length, so a chord loop can play at the same time as a melody. <strong>Follow the note</strong> moves the melody in the scale to the pad you play, so a single pad can transpose the whole loop. The tempo is shared with the arpeggiator.',
  },
  'fxpad-set': {
    sv: 'Effektplattan är en XY-platta som styr effekter på allt ljud – även sequencern, arpeggiatorn och line-in. Rör pekaren över plattan: vågrätt och lodrätt styr var sin effekt (till exempel filter och eko). Plattan finns i den avancerade versionen. Den kan hållas kvar eller släppas tillbaka när du lyfter pekaren.',
    en: 'The effect pad is an XY pad that controls effects on all sound – including the sequencer, the arpeggiator and line-in. Move the pointer over the pad: horizontal and vertical movement each control one effect (for example filter and echo). The pad is part of the advanced version. It can stay where you leave it or spring back when you lift the pointer.',
  },
  'vibrato-set': {
    sv: 'Vibrato får tonen att vibrera i tonhöjd. Här väljer du hur man sätter igång det: genom att vicka pekaren fram och tillbaka på en ruta som låter. Hastighet och djup ställer du in själv. Med Läge på rutan kan vibratomängden i stället styras av var på rutan pekaren är.',
    en: 'Vibrato makes the pitch of the note waver. Here you choose how to start it: by wiggling the pointer back and forth on a pad that is sounding. You set the speed and depth yourself. With Position on the pad the amount of vibrato can instead be controlled by where on the pad the pointer is.',
  },
  'pos-set': {
    sv: 'Läge på rutan låter en rörelse <em>inne i</em> rutan styra ljudet medan den låter: filter, volym, vibrato, tonhöjd (böj upp en helton), voicing på Ackord eller ljudmotorns egna parametrar. Det är samma sak som en ”pitch wheel” eller ett XY-läge, men på varje ruta. Du kan också välja det som mål i en koppling för ansikte eller joystick.',
    en: 'Position on the pad lets movement <em>inside</em> a pad control the sound while it sounds: filter, volume, vibrato, pitch (bend up a whole tone), voicing on Chords or the sound engine’s own parameters. It works like a pitch wheel or an XY mode, but on every pad. You can also choose it as the target of a mapping for face or joystick.',
  },
  'ball-set': {
    sv: 'Boll som pekare: en boll som studsar eller rullar över skärmen och spelar rutorna den träffar. Det går att använda när man inte kan styra en pekare själv – bollen rör sig av sig själv. Du ställer in fart, storlek och hur bollen studsar. Bollen finns i den avancerade versionen.',
    en: 'Ball as pointer: a ball that bounces or rolls across the screen and plays the pads it hits. It is useful when you cannot steer a pointer yourself – the ball moves on its own. You set its speed, size and how it bounces. The ball is part of the advanced version.',
  },
  'xy-set': {
    sv: 'XY-plattan är en yta där tonhöjden glider jämnt från vänster till höger och ljudet blir ljusare uppåt. Den passar för glidande ljud, effekter och för den som vill spela utan fasta rutor. <strong>Skala</strong> låter tonhöjden hoppa till närmaste ton i tonarten i stället för att glida. <strong>Omfång</strong> bestämmer hur många oktaver plattan täcker. Klang väljer ljud, och i den avancerade versionen kan man spela in några sekunder med mikrofonen och spela den som ljud.',
    en: 'The XY pad is a surface where the pitch glides smoothly from left to right and the sound gets brighter upwards. It suits gliding sounds, effects and anyone who wants to play without fixed pads. <strong>Scale</strong> makes the pitch jump to the nearest note in the key instead of gliding. <strong>Range</strong> decides how many octaves the pad covers. Tone chooses the sound, and in the advanced version you can record a few seconds with the microphone and play it as a sound.',
  },
  'xy-fx': {
    sv: 'Effekter för XY-plattan: egen effektkedja (drive, chorus, delay, reverb, post-filter) med egna inställningar, helt skild från rutornas effekter. Så kan XY-plattan ha mycket eko medan rutorna är torra.',
    en: 'Effects for the XY pad: its own effect chain (drive, chorus, delay, reverb, post filter) with its own settings, completely separate from the pads’ effects. That way the XY pad can have plenty of echo while the pads stay dry.',
  },
  'access-quick': {
    sv: 'Snabbval är färdiga profiler för hur man spelar: till exempel med mus, med ögonstyrning som klickar själv, med en kontakt eller med ansiktet. Välj en profil först, och finjustera sedan under Blick &amp; mus, Kontakt, Tangentbord, Joystick och Ansikte.',
    en: 'Quick choices are ready-made profiles for how you play: for example with a mouse, with eye control that clicks by itself, with a single switch or with your face. Pick a profile first, then fine-tune under Gaze &amp; mouse, Switch, Keyboard, Joystick and Face.',
  },
  'eyetest-set': {
    sv: 'Ögontestet mäter hur stadig och träffsäker din pekare är – med ögonstyrning, huvudmus eller vanlig mus – och föreslår inställningar: hur länge man ska vila på en ruta, hur mycket darr som ska tolereras, träffzon och storlek på rutorna. Förslaget tillämpas först när du trycker på Använd förslaget. Det kan göras om när som helst, till exempel efter en ny kalibrering av ögonstyrningen.',
    en: 'The eye test measures how steady and accurate your pointer is – with eye control, a head mouse or a regular mouse – and suggests settings: how long to rest on a pad, how much tremor to tolerate, hit zone and the size of the pads. The suggestion is only applied when you press Use the suggestion. It can be redone at any time, for example after recalibrating the eye tracker.',
  },
  'gaze-set': {
    sv: 'För ögonstyrning och mus, där pekaren sveper över rutorna. <strong>Aktiveringstid</strong> är hur länge pekaren ska vila på en ruta innan den låter, <strong>spärrtid</strong> hindrar att samma ruta spelas om direkt, <strong>darrtolerans</strong> ignorerar små ofrivilliga rörelser och <strong>träffzon</strong> låter en pekare som är lite fel räknas som på närmaste ruta. <strong>Vila</strong> pausar rutorna så att ögonen kan vila.',
    en: 'For eye control and mouse, where the pointer sweeps over the pads. <strong>Dwell time</strong> is how long the pointer must rest on a pad before it sounds, <strong>lockout</strong> stops the same pad from replaying at once, <strong>tremor tolerance</strong> ignores small involuntary movements and <strong>hit zone</strong> lets a pointer that is slightly off count as on the nearest pad. <strong>Rest</strong> pauses the pads so your eyes can rest.',
  },
  'switch-set': {
    sv: 'För den som spelar med en eller två kontakter (switchar). Med en kontakt går markeringen runt rutorna automatiskt (avsökning) och kontakten väljer; med två flyttar den första och den andra väljer. Du ställer in hastighet, vilka rutor som ingår och vad kontakten är (mellanslag, en tangent eller en joystickknapp).',
    en: 'For people who play with one or two switches. With one switch the marker steps through the pads automatically (scanning) and the switch selects; with two, the first moves and the second selects. You set the speed, which pads are included and what the switch is (space, a key or a joystick button).',
  },
  'keys-set': {
    sv: 'Rutornas tangenter: tryck på en ruta och sedan på tangenten eller joystickknappen som ska spela den. Då kan man spela som på ett piano eller en trummaskin med tangentbordet. ✕ tar bort kopplingen. Samma tangent kan inte ligga på två rutor.',
    en: 'Keys for the pads: press a pad and then the key or joystick button that should play it. That lets you play like a piano or a drum machine with the keyboard. ✕ removes the mapping. The same key cannot be on two pads.',
  },
  'shortcut-set': {
    sv: 'Kortkommandon för funktioner i appen: byt sida, öppna inställningar, starta arpeggiatorn, vila och mycket mer. Välj en funktion och tryck på den tangent du vill ha. De kan också användas som mål i kopplingar för ansikte och joystick.',
    en: 'Shortcuts for functions in the app: switch page, open settings, start the arpeggiator, rest and much more. Choose a function and press the key you want. They can also be used as targets in mappings for face and joystick.',
  },
  'gamepad-set': {
    sv: 'Joystick och spelkontroll (USB eller Bluetooth) kan spela rutorna: knappar och spakar väljer, flyttar markeringen och spelar. Alla axlar finns som källor i Kopplingar, med dödzon, så spakar och avtryckare kan styra jämnt – till exempel välja ruta över hela omfånget eller styra filter. Huvudspårning som görs om till ett virtuellt joystick syns här som en joystick. Hur en viss spårare ska ställas in är inte provat och beror på tillverkarens program.',
    en: 'A joystick or gamepad (USB or Bluetooth) can play the pads: buttons and sticks select, move the marker and play. All axes are available as sources in Mappings, with a dead zone, so sticks and triggers can control smoothly – for example choose a pad across the whole range or control the filter. Head tracking turned into a virtual joystick shows up here as a joystick. How to set up a particular tracker has not been tested and depends on the maker’s software.',
  },
  'face-set': {
    sv: 'Ansiktsstyrning använder kameran för att läsa vrida, nicka, luta, blinka, öppna munnen, munnens bredd och tunga ut. Bilden bearbetas bara på enheten och sparas aldrig. Gör i ordning: 1) slå på kameran och kalibrera (titta rakt fram med slappt ansikte), 2) anpassa omfånget till dig, 3) välj vad rörelserna ska styra under Kopplingar. Kameran kan visas som bakgrund eller infälld bild på spelsidan, och rutorna kan döljas helt medan ansiktsstyrningen är på.',
    en: 'Face control uses the camera to read turn, nod, tilt, blink, mouth open, mouth width and tongue out. The image is processed only on the device and never saved. Do it in order: 1) switch on the camera and calibrate (look straight ahead with a relaxed face), 2) fit the range to you, 3) choose what the movements control under Mappings. The camera can be shown as a background or inset image on the play page, and the pads can be hidden entirely while face control is on.',
  },
  'links-set': {
    sv: 'Kopplingar är en tabell över vad som styr vad. På varje rad väljer du en <strong>källa</strong> (en ansiktsrörelse eller en joystickaxel) och ett mål (<strong>Styr</strong>): spela en ruta, välja ruta över hela omfånget, Läge på rutan, ett reglage eller en funktion. Källor kan blandas, till exempel välja ruta med spaken och spela med munnen. Händelser (spela, bekräfta) har tröskel och håll; reglage följer rörelsen mellan Från och Till.',
    en: 'Mappings are a table of what controls what. On each row you choose a <strong>source</strong> (a face movement or a joystick axis) and a target (<strong>Controls</strong>): play a pad, choose a pad across the whole range, Position on the pad, a slider or a function. Sources can be mixed, for example choosing the pad with the stick and playing with your mouth. Events (play, confirm) have a threshold and hold; sliders follow the movement between From and To.',
  },
  'look-set': {
    sv: 'Hur appen ser ut: storlek på text och rutor, pekarens utseende, kontrast och rörelse. Minska rörelse tar bort animationer. Här finns även val som gör reglage lättare att använda med osäker hand.',
    en: 'How the app looks: size of text and pads, pointer appearance, contrast and motion. Reduce motion removes animations. There are also options that make controls easier to use with an unsteady hand.',
  },
  'screen-set': {
    sv: 'Håll skärmen tänd hindrar att skärmen släcks medan appen är öppen och startad. Bra när man spelar med ögon, kontakt eller ansikte och inte rör skärmen. Skärmen släpps när appen döljs. Fungerar inte i alla webbläsare.',
    en: 'Keep the screen on stops the screen from switching off while the app is open and started. Useful when you play with eyes, a switch or your face and do not touch the screen. The screen is released when the app is hidden. It does not work in every browser.',
  },
  'buttons-set': {
    sv: 'Välj vilka knappar som syns i spelraden på spelytan: FX-platta, Song, Seq, Effekter, Arp och Boll. En funktion som är påslagen fortsätter fungera även om knappen göms. Göm det du inte använder så blir spelraden lugnare, särskilt på en liten skärm.',
    en: 'Choose which buttons are shown in the play bar on the play surface: FX pad, Song, Seq, Effects, Arp and Ball. A function that is switched on keeps working even if its button is hidden. Hide what you do not use to make the play bar calmer, especially on a small screen.',
  },
  'lock-set': {
    sv: 'Låst spelyta hindrar att man råkar ändra något medan man spelar: man kan låsa ljud, presets och mer, så att en slarvig rörelse eller ett oavsiktligt klick inte byter ljud eller öppnar inställningar.',
    en: 'A locked play surface stops you from changing something by accident while you play: you can lock the sound, presets and more, so a careless movement or an unintended click does not change the sound or open settings.',
  },
  'sound-now': {
    sv: 'Visar vilket ljud som används just nu på sidan du spelar på. Toner och Ackord har var sitt ljud. Klicka för att välja ett annat eller skruva själv.',
    en: 'Shows which sound is used right now on the page you are playing. Notes and Chords each have their own sound. Click to choose another or to tweak it yourself.',
  },
  'library': {
    sv: 'Färdiga ljud, sorterade efter ljudmotor. Klicka på ett ljud för att ladda det och provlyssna. Skruva sedan vidare under Skruva själv om du vill ändra det.',
    en: 'Ready-made sounds, sorted by sound engine. Click a sound to load it and listen. Then keep tweaking under Tweak yourself if you want to change it.',
  },
  'synth': {
    sv: 'Skruva själv: här byggs ljudet. Välj ljudmotor (vågformer, FM, fysikalisk modellering, wavetable, röst, blås och fler), skruva på klang, filter, kuvert och effekter som eko och reverb. Ändringarna hörs direkt, och du kan spara ljudet i Profil/preset.',
    en: 'Tweak yourself: this is where the sound is built. Choose a sound engine (waveforms, FM, physical modelling, wavetable, voice, wind and more), tweak tone, filter, envelope and effects such as echo and reverb. Changes are heard at once, and you can save the sound in Profile/preset.',
  },
  'out-set': {
    sv: 'Utgång väljer vart ljudet går: ljud i appen, MIDI till ett instrument eller en dator, och/eller OSC. Med ljud i appen avstängt spelar rutorna bara till MIDI eller OSC.',
    en: 'Output chooses where the sound goes: sound in the app, MIDI to an instrument or a computer, and/or OSC. With the in-app sound off the pads only play to MIDI or OSC.',
  },
  'osc-set': {
    sv: 'OSC skickar spelade toner som meddelanden till program som förstår det, till exempel Max, Pure Data eller TouchDesigner. Webbläsare kan inte skicka OSC direkt, så det går via en liten brygga som körs på datorn (node tools/osc-bridge.mjs). Du anger adress och prefix.',
    en: 'OSC sends played notes as messages to programs that understand it, for example Max, Pure Data or TouchDesigner. Browsers cannot send OSC directly, so it goes through a small bridge running on the computer (node tools/osc-bridge.mjs). You set the address and prefix.',
  },
  'midi-set': {
    sv: 'MIDI skickar tonerna till ett anslutet instrument, en dator eller ett program via Web MIDI. Välj utgång, kanal och anslagsstyrka. Med Läge på rutan skickas filter, volym och vibrato som CC-meddelanden, och tonhöjdsböjning som pitch bend. Kräver en webbläsare med stöd för Web MIDI (inte Safari på iPhone).',
    en: 'MIDI sends the notes to a connected instrument, a computer or a program through Web MIDI. Choose the output, channel and velocity. With Position on the pad, filter, volume and vibrato are sent as CC messages and pitch bends as pitch bend. Requires a browser that supports Web MIDI (not Safari on iPhone).',
  },
  'pupils-set': {
    sv: 'Profiler är till för läraren. En profil sparar <strong>hur man spelar</strong>: spelsätt och tider, ögon-, kontakt-, ansikts- och joystickstyrning, rutstorlek, kontrast och vilka knappar som syns på spelytan. Profilens egna <strong>presets hör till profilen</strong>: varje profil har sin egen lista. Ett preset sparar musiken (ljud, ackord, toner, inspelade ljud på rutorna), Enkel/Avancerad, vilken sida du stod på (Toner, Ackord eller XY) och <strong>vilket styrsätt</strong> som används (t.ex. en låt med kontakt, en annan med ansikte). Inställningarna för varje styrsätt (ögon, kontakt, ansikte, kalibrering m.m.) sparas i profilen och är desamma i alla presets. <strong>Song</strong>, arpeggiator och stegsequencer sparas också med presetet. Välj profil här, i sidhuvudet eller på startskärmen ("Vem spelar?"). Med <strong>Spara ändringar automatiskt</strong> hamnar det du ändrar under Styrning och Visning i den valda profilen. Exportera profilerna till en fil (med presets) för att flytta dem till en annan enhet. Profilerna ligger i webbläsaren på den här enheten och försvinner om webbplatsdata rensas, så exportera en säkerhetskopia.',
    en: 'Profiles are for the teacher. A profile saves <strong>how you play</strong>: play mode and timings, eye, switch, face and joystick control, pad size, contrast and which buttons are shown on the play area. The profile\'s own <strong>presets belong to the profile</strong>: each profile has its own list. A preset saves the music (sound, chords, notes, recorded pad sounds), Simple/Advanced, which page you were on (Notes, Chords or XY) and <strong>which control type</strong> is used (e.g. one song with a switch, another with the face). The settings for each control type (eyes, switch, face, calibration etc.) are kept in the profile and are the same in every preset. <strong>Song</strong>, arpeggiator and step sequencer are saved with the preset too. Choose a profile here, in the header or on the start screen ("Who is playing?"). With <strong>Save changes automatically</strong> what you change under Control and Display is stored in the selected profile. Export the profiles to a file (with presets) to move them to another device. Profiles live in the browser on this device and disappear if site data is cleared, so export a backup.',
  },
  'synth-g-engine': {
    sv: 'Motorn är själva ljudgeneratorn. <strong>Oscillatorer</strong> är det klassiska (vågformer genom filter), <strong>Sträng</strong> och <strong>Resonans</strong> låter som slagna eller plockade ting, <strong>FM</strong> ger metalliska och klockliknande toner, <strong>Wavetable</strong> glider mellan vågformer och det finns även röst-, blås- och granulärmotorer. Byter du motor ändras vilka grupper som visas under.',
    en: 'The engine is the sound generator itself. <strong>Oscillators</strong> are the classic kind (waveforms through a filter), <strong>String</strong> and <strong>Resonance</strong> sound like struck or plucked things, <strong>FM</strong> gives metallic and bell-like tones, <strong>Wavetable</strong> glides between waveforms, and there are voice, wind and granular engines too. Changing the engine changes which groups are shown below.',
  },
  'synth-g-osc1': {
    sv: 'Oscillator 1 är grundtonen: vågformen (sinus är mjuk, sågtand och fyrkant är skarpa), oktav och finstämning. Börja här när du vill forma ett eget ljud.',
    en: 'Oscillator 1 is the base tone: the waveform (sine is soft, sawtooth and square are sharp), octave and fine tuning. Start here when shaping your own sound.',
  },
  'synth-g-osc2': {
    sv: 'Oscillator 2 läggs till oscillator 1. <strong>Mix</strong> blandar ihop dem, och en lätt avstämning mellan dem ger ett fylligare, "bredare" ljud. <strong>FM</strong> låter oscillator 2 förvränga oscillator 1 till metalliska toner.',
    en: 'Oscillator 2 is added to oscillator 1. <strong>Mix</strong> blends them, and a slight detune between them gives a fuller, "wider" sound. <strong>FM</strong> lets oscillator 2 distort oscillator 1 into metallic tones.',
  },
  'synth-g-filter': {
    sv: 'Filtret tar bort delar av ljudet. <strong>Lågpass</strong> släpper igenom det mörka och gör ljudet mjukare, <strong>högpass</strong> tar bort basen, <strong>bandpass</strong> släpper bara igenom ett band. <strong>Frekvens</strong> är var gränsen går, och <strong>Q</strong> (resonans) förstärker just där och ger ett vasst, vinande ljud.',
    en: 'The filter removes parts of the sound. <strong>Low-pass</strong> lets the dark through and softens the sound, <strong>high-pass</strong> removes the bass, <strong>band-pass</strong> lets only one band through. <strong>Frequency</strong> is where the cutoff lies, and <strong>Q</strong> (resonance) boosts right there for a sharp, whistling sound.',
  },
  'synth-g-env': {
    sv: 'Volymkurvan (ADSR) bestämmer hur ljudet utvecklas efter att du tryckt: <strong>Attack</strong> hur snabbt det kommer in (kort = slag, långt = mjukt), <strong>Decay</strong> hur snabbt det faller till <strong>Sustain</strong> (nivån som hålls medan du håller kvar), och <strong>Release</strong> hur länge det klingar ut efter att du släppt.',
    en: 'The envelope (ADSR) decides how the sound develops after you press: <strong>Attack</strong> how fast it comes in (short = a hit, long = soft), <strong>Decay</strong> how fast it falls to <strong>Sustain</strong> (the level held while you keep pressing), and <strong>Release</strong> how long it rings out after you let go.',
  },
  'synth-g-lfo': {
    sv: 'LFO är en långsam svängning som får något att vandra av sig självt: <strong>vibrato</strong> (tonhöjden), <strong>tremolo</strong> (volymen) eller <strong>filter</strong> (ljusare och mörkare). <strong>Hastighet</strong> är hur snabbt den svänger och <strong>Djup</strong> hur mycket.',
    en: 'An LFO is a slow oscillation that makes something move by itself: <strong>vibrato</strong> (pitch), <strong>tremolo</strong> (volume) or <strong>filter</strong> (brighter and darker). <strong>Rate</strong> is how fast it swings and <strong>Depth</strong> how much.',
  },
  'synth-fx': {
    sv: 'Effekterna läggs på ljudet efter filtret: <strong>eko</strong> (delay) upprepar tonen, <strong>reverb</strong> ger rumsklang, och det finns även kor och distorsion. Lite räcker långt – för mycket reverb gör det grumligt, särskilt med ackord.',
    en: 'The effects are added to the sound after the filter: <strong>echo</strong> (delay) repeats the note, <strong>reverb</strong> gives room sound, and there are chorus and distortion too. A little goes a long way – too much reverb gets muddy, especially with chords.',
  },
  'synth-g-fm': {
    sv: 'FM-motorn bygger ljudet av små svängningar (operatorer) som påverkar varandra. <strong>Algoritmen</strong> bestämmer hur de är kopplade, och det ger allt från mjuka elpianon till klockor och metall. Prova olika algoritmer och lyssna.',
    en: 'The FM engine builds the sound from small oscillations (operators) that affect each other. The <strong>algorithm</strong> decides how they are connected, giving anything from soft electric pianos to bells and metal. Try different algorithms and listen.',
  },
  'synth-g-wt': {
    sv: 'Wavetable glider mellan olika vågformer i en <strong>tabell</strong>. <strong>Position</strong> väljer var i tabellen du är, och rör du den (till exempel med LFO) förändras klangen medan tonen håller. Bra för levande, föränderliga ljud.',
    en: 'Wavetable glides between different waveforms in a <strong>table</strong>. <strong>Position</strong> picks where in the table you are, and moving it (for example with an LFO) changes the timbre while the note holds. Good for lively, evolving sounds.',
  },
  'synth-g-voice': {
    sv: 'Röstmotorn formar vokaler, som "aa" och "oo". <strong>Röstläge</strong> väljer typ av röst eller kör, och reglagen ändrar vokalen och hur många röster som sjunger tillsammans.',
    en: 'The voice engine shapes vowels, like "ah" and "oo". <strong>Voice type</strong> picks the kind of voice or choir, and the controls change the vowel and how many voices sing together.',
  },
  'synth-g-wind': {
    sv: 'Blåsmotorn efterliknar ett blåsinstrument: <strong>flöjt</strong> (luftigt) eller <strong>rörblad</strong> (klarinett, mer nasalt). Reglagen styr hur mycket luft och andning det är i tonen.',
    en: 'The wind engine imitates a wind instrument: <strong>flute</strong> (airy) or <strong>reed</strong> (clarinet, more nasal). The controls set how much air and breath is in the tone.',
  },
  'synth-g-grain': {
    sv: 'Granulär syntes delar en <strong>källa</strong> (ett ljud) i små korn och spelar upp dem tätt. Kornens storlek och spridning ger allt från skimrande moln till knastrande texturer. Passar atmosfärer mer än melodier.',
    en: 'Granular synthesis cuts a <strong>source</strong> (a sound) into tiny grains and plays them densely. Grain size and spread give anything from shimmering clouds to crackling textures. Better for atmospheres than melodies.',
  },
  'synth-g-vocoder': {
    sv: 'Vocodern gör att ett ljud "pratar" med formen från ett annat. Fler <strong>band</strong> ger tydligare, mer begriplig röst, färre ger ett mer robotaktigt ljud.',
    en: 'The vocoder makes one sound "talk" with the shape of another. More <strong>bands</strong> give a clearer, more intelligible voice, fewer give a more robotic sound.',
  },
  'user-presets': {
    sv: 'Profil/preset sparar allt på ett ställe under ett namn: ljud, ackord, färger, formation och alla inställningar. Ladda ett preset för att komma tillbaka till exakt det läget. Tryck på <strong>Spara</strong> på spelsidorna för att spara: du namnger presetet, ser vad som sparas och kan skriva över, byta namn på eller ta bort sparade presets. De sparas på den här enheten. Även Song, arpeggiator och sequencer följer med.',
    en: 'Profile/preset saves everything in one place under a name: sound, chords, colours, formation and all settings. Load a preset to get back to exactly that state. Press <strong>Save</strong> on the play pages to save: you name the preset, see what is saved and can overwrite, rename or delete saved presets. They are saved on this device. Song, arpeggiator and sequencer are included too.',
  },
  'reset-set': {
    sv: 'Återställ appen: tillbaka som när den öppnades första gången (Enkel version, standardljud, standardackord), eller radera allt som appen sparat. Profil/preset och inspelningar finns kvar vid vanlig återställning. Att radera allt går inte att ångra.',
    en: 'Reset the app: back to how it was the first time it opened (Simple version, default sound, default chords), or erase everything the app has saved. Profile/preset and recordings are kept on a normal reset. Erasing everything cannot be undone.',
  },
};

function setupHelp() {
  const en = typeof LANG !== 'undefined' && LANG === 'en';
  document.querySelectorAll('#settings fieldset').forEach((fs) => {
    const legend = fs.querySelector(':scope > legend');
    if (!legend || legend.querySelector('.help-btn')) return;
    const label = [...legend.childNodes].filter((n) => n.nodeType === 3 || !n.classList?.contains('adv-tag')).map((n) => n.textContent).join('').trim();
    const h = HELP[fs.id] || HELP[label];
    if (!h) return;
    const box = document.createElement('div');
    box.className = 'help-box';
    box.hidden = true;
    const text = document.createElement('p');
    text.innerHTML = en ? h.en : h.sv;
    box.append(text);
    // De längre hjälptexterna som redan stod i gruppen (med egna översättningar) flyttas hit
    fs.querySelectorAll('p.hint').forEach((p) => {
      if (p.textContent.trim().length > 150 && !p.closest('#pos-hint')) box.append(p);
    });
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'help-btn';
    btn.textContent = '?';
    btn.setAttribute('aria-expanded', 'false');
    btn.setAttribute('aria-label', `${en ? 'More about' : 'Mer om'} ${label}`);
    btn.title = en ? 'More about this' : 'Läs mer om den här funktionen';
    btn.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      box.hidden = !box.hidden;
      btn.setAttribute('aria-expanded', String(!box.hidden));
    });
    legend.append(' ', btn);
    legend.after(box);
  });
}
