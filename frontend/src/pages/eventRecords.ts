/* After-the-event records ("Protokoll"): what an edition was like, kept so people
   can come back to it — photos, the run of the evening, the food with recipes,
   and the slides or documents the team held on to.

   Demo content for now. The shape maps 1:1 onto a future CMS block on the event
   post (photos[], protocol[], dishes[], documents[]), so wiring it to the
   backend later is a data change, not a redesign. */

type Text = { en: string; de: string };

export type RecordPhoto = { src: string; caption: Text };
export type RecordStep = { time: string; what: Text };
export type RecordDish = {
  name: string;
  note: Text;
  recipe?: { serves: string; ingredients: string[]; steps: string[] };
};
export type Slide = {
  kicker?: string;
  title: string;
  lines?: string[];
  image?: string;
  tone?: "olive" | "orange" | "cream";
};
export type RecordDoc = {
  title: Text;
  type: "Slides" | "PDF" | "Playlist" | "List";
  info: Text;
  /** When present, the document opens in the slide viewer. */
  slides?: Slide[];
};

export type EditionRecord = {
  id: string;
  formatKey: string;
  title: Text;
  date: Text;
  meta: Text;
  intro: Text;
  photos: RecordPhoto[];
  protocol: RecordStep[];
  dishes: RecordDish[];
  documents: RecordDoc[];
};

export const EDITION_RECORDS: Record<string, EditionRecord> = {
  "ecuadorian-country-evening": {
    id: "ecuadorian-country-evening",
    formatKey: "country-evening",
    title: { en: "Ecuadorian Country Evening", de: "Ecuadorianischer Länderabend" },
    date: { en: "Tue · Jun 16, 2026", de: "Di · 16. Juni 2026" },
    meta: { en: "30 spots · full", de: "30 Plätze · ausgebucht" },
    intro: { en: "Four students from Quito and Guayaquil cooked for thirty, walked us from the Andes to the Galápagos in pictures, and finished the night teaching everyone a bomba step.", de: "Vier Studierende aus Quito und Guayaquil kochten für dreißig Gäste, nahmen uns mit Bildern von den Anden bis zu den Galápagosinseln mit und zeigten uns zum Abschluss einen Bomba-Schritt." },
    photos: [
      { src: "/static/img/site/country-evening.jpg", caption: { en: "the long table, second helping", de: "Nachschlag an der langen Tafel" } },
      { src: "/static/img/site/international-tuesday.jpg", caption: { en: "quiz round between courses", de: "Quizrunde zwischen den Gängen" } },
      { src: "/static/img/site/about-team.jpg", caption: { en: "the cooking crew takes a bow", de: "Applaus für das Küchenteam" } },
    ],
    protocol: [
      { time: "19:00", what: { en: "Doors open, Ecuadorian playlist on, map of Ecuador pinned to the board", de: "Einlass mit ecuadorianischer Musik und einer Karte von Ecuador an der Pinnwand" } },
      { time: "19:20", what: { en: "Presentation: from the Andes to the Pacific, 24 slides and two volcano stories", de: "Vortrag: von den Anden zum Pazifik, 24 Folien und zwei Vulkangeschichten" } },
      { time: "20:00", what: { en: "Food is served: llapingachos, encebollado, and tres leches for dessert", de: "Es gibt Llapingachos, Encebollado und Tres Leches zum Nachtisch" } },
      { time: "21:00", what: { en: "Country quiz, winning table gets the leftover tres leches", de: "Länderquiz: Der Siegertisch bekommt die übrigen Tres Leches" } },
      { time: "21:30", what: { en: "Bomba dance crash course, everyone on their feet", de: "Bomba-Tanzkurs für alle" } },
    ],
    dishes: [
      {
        name: "Llapingachos",
        note: { en: "Fried potato cakes with cheese, the evening's favourite.", de: "Gebratene Kartoffelküchlein mit Käse, der Favorit des Abends." },
        recipe: {
          serves: "Serves 6",
          ingredients: [
            "1 kg floury potatoes, boiled and mashed",
            "1 small onion, finely chopped and softened in butter",
            "150 g grated cheese (queso fresco or mozzarella)",
            "Salt, achiote or paprika",
          ],
          steps: [
            "Mix the mash with the onion, season, and let it cool.",
            "Form palm-sized patties and press a spoon of cheese into the middle of each.",
            "Rest 30 minutes in the fridge so they hold together.",
            "Fry in a hot pan until both sides are deeply golden.",
          ],
        },
      },
      {
        name: "Encebollado",
        note: { en: "Fish and yuca soup with pickled onion, the classic hangover cure.", de: "Fischsuppe mit Maniok und eingelegten Zwiebeln, ein Klassiker nach einer langen Nacht." },
      },
      {
        name: "Tres Leches",
        note: { en: "Sponge cake soaked in three kinds of milk.", de: "Biskuitkuchen, getränkt mit drei Sorten Milch." },
        recipe: {
          serves: "One tray, ~12 pieces",
          ingredients: [
            "1 sponge cake (baked or bought)",
            "1 can condensed milk",
            "1 can evaporated milk",
            "250 ml cream, plus whipped cream to top",
          ],
          steps: [
            "Whisk the three milks together.",
            "Poke the cooled sponge all over and pour the milk mix slowly on top.",
            "Chill at least 4 hours, ideally overnight.",
            "Top with whipped cream and cinnamon before serving.",
          ],
        },
      },
    ],
    documents: [
      {
        title: { en: "Ecuador — from the Andes to the Pacific", de: "Ecuador: von den Anden zum Pazifik" },
        type: "Slides",
        info: { en: "5 of 24 slides kept as a taster", de: "5 von 24 Folien zum Reinschauen" },
        slides: [
          {
            tone: "olive",
            kicker: "Country Evening · Jun 16",
            title: "Ecuador",
            lines: ["From the Andes to the Pacific", "Presented by Camila, Diego, Valeria & Mateo"],
          },
          {
            kicker: "Where we are from",
            title: "Four regions, one country",
            lines: [
              "La Costa: beaches, banana ports, encebollado",
              "La Sierra: Quito at 2,850 m, volcano views",
              "La Amazonía: a third of the country is rainforest",
              "Galápagos: the islands Darwin made famous",
            ],
            image: "/static/img/site/international-weekend.jpg",
          },
          {
            kicker: "What you just ate",
            title: "Tonight's menu",
            lines: [
              "Llapingachos: potato cakes with cheese",
              "Encebollado: fish soup, the national cure",
              "Tres leches: cake soaked in three milks",
            ],
            image: "/static/img/site/country-evening.jpg",
          },
          {
            tone: "orange",
            kicker: "Listen",
            title: "Pasillo, bomba, cumbia",
            lines: ["The playlist is on the record page", "Bomba crash course after dessert"],
          },
          {
            tone: "olive",
            kicker: "Gracias",
            title: "Come find us at Café Lingua",
            lines: ["Spanish table, every month", "Ask us anything about Ecuador"],
          },
        ],
      },
      { title: { en: "Evening playlist", de: "Playlist des Abends" }, type: "Playlist", info: { en: "34 songs · cumbia to pasillo", de: "34 Lieder von Cumbia bis Pasillo" } },
    ],
  },
  "egyptian-breakfast": {
    id: "egyptian-breakfast",
    formatKey: "international-breakfast",
    title: { en: "Egyptian Breakfast", de: "Ägyptisches Frühstück" },
    date: { en: "Sat · Jun 27, 2026", de: "Sa · 27. Juni 2026" },
    meta: { en: "40 spots · €2 deposit", de: "40 Plätze · 2 € Kaution" },
    intro: { en: "A Saturday-morning table full of ful, ta'ameya and sweet tea, with a short photo tour of Cairo between the first and second pot of coffee.", de: "Am Samstagmorgen gab es Ful, Ta’ameya und süßen Tee. Zwischen der ersten und der zweiten Kanne Kaffee ging es auf eine kurze Fotoreise durch Kairo." },
    photos: [
      { src: "/static/img/site/international-breakfast.jpg", caption: { en: "the buffet before the doors opened", de: "das Buffet vor dem Einlass" } },
      { src: "/static/img/site/cafe-lingua.jpg", caption: { en: "slow morning, long conversations", de: "ein ruhiger Morgen mit langen Gesprächen" } },
    ],
    protocol: [
      { time: "09:00", what: { en: "Kitchen crew starts: ful on the stove, ta'ameya mix resting", de: "Das Küchenteam beginnt: Ful auf dem Herd, die Ta’ameya-Mischung ruht" } },
      { time: "10:00", what: { en: "Doors open, mint tea and karkadeh poured", de: "Einlass mit Minztee und Karkadeh" } },
      { time: "10:45", what: { en: "Photo tour: Cairo, Alexandria, and the White Desert", de: "Fotoreise durch Kairo, Alexandria und die Weiße Wüste" } },
      { time: "12:00", what: { en: "The kitchen opens for questions", de: "Das Küchenteam beantwortet Fragen" } },
    ],
    dishes: [
      {
        name: "Ful Medames",
        note: { en: "Slow-stewed fava beans with cumin, lemon and olive oil.", de: "Langsam gegarte dicke Bohnen mit Kreuzkümmel, Zitrone und Olivenöl." },
        recipe: {
          serves: "Serves 8",
          ingredients: [
            "2 cans fava beans (or 400 g dried, soaked overnight)",
            "3 cloves garlic, crushed",
            "1 tsp ground cumin",
            "Juice of 2 lemons, good olive oil",
            "Tomato, parsley and onion to top",
          ],
          steps: [
            "Warm the beans in their liquid, then mash roughly.",
            "Stir in garlic, cumin and lemon juice; season well.",
            "Serve with a deep pool of olive oil and the chopped toppings.",
            "Eat with warm baladi or pita bread.",
          ],
        },
      },
      {
        name: "Ta'ameya",
        note: { en: "Egyptian falafel, made from fava beans and lots of herbs.", de: "Ägyptische Falafel aus dicken Bohnen und vielen Kräutern." },
        recipe: {
          serves: "~25 pieces",
          ingredients: [
            "500 g dried split fava beans, soaked overnight",
            "1 bunch each parsley, coriander, dill",
            "1 onion, 4 cloves garlic",
            "1 tsp cumin, 1 tsp coriander seed, sesame to coat",
          ],
          steps: [
            "Blend the drained beans with the herbs, onion, garlic and spices to a coarse green paste.",
            "Rest 30 minutes, then form small patties and press sesame onto both sides.",
            "Fry in hot oil until dark brown and crisp.",
            "Serve in bread with tahina and salad.",
          ],
        },
      },
    ],
    documents: [
      {
        title: { en: "Egypt in 40 photos", de: "Ägypten in 40 Fotos" },
        type: "Slides",
        info: { en: "4 of 40 slides kept as a taster", de: "4 von 40 Folien zum Reinschauen" },
        slides: [
          {
            tone: "orange",
            kicker: "International Breakfast · Jun 27",
            title: "صباح الخير — Good morning, Egypt",
            lines: ["A photo tour between the first and second coffee"],
          },
          {
            kicker: "Cairo",
            title: "The city that never whispers",
            lines: ["22 million neighbours", "Breakfast of champions: ful from a street cart"],
            image: "/static/img/site/international-breakfast.jpg",
          },
          {
            kicker: "On the table",
            title: "What a breakfast table holds",
            lines: [
              "Ful medames, ta'ameya, baladi bread",
              "White cheese, tomatoes, mint tea, karkadeh",
              "More food and photos on the record page",
            ],
            image: "/static/img/site/cafe-lingua.jpg",
          },
          {
            tone: "olive",
            kicker: "شكرا",
            title: "Shukran for coming",
            lines: ["Next breakfast: last Saturday of the month", "Bring a friend and an empty stomach"],
          },
        ],
      },
    ],
  },
  lille: {
    id: "lille",
    formatKey: "weekend-trip",
    title: { en: "Day trip to Lille", de: "Tagesausflug nach Lille" },
    date: { en: "Sat · Jun 6, 2026", de: "Sa · 6. Juni 2026" },
    meta: { en: "54 seats · 28 €", de: "54 Plätze · 28 €" },
    intro: { en: "Sold out the evening registration opened. Old town walk in the morning, free afternoon in braderie weather, and one train almost missed on the way back.", de: "Noch am ersten Anmeldeabend ausgebucht. Vormittags ein Altstadtspaziergang, nachmittags freie Zeit bei bestem Flohmarktwetter. Auf dem Rückweg hätten wir fast den Zug verpasst." },
    photos: [
      { src: "/static/img/site/international-weekend.jpg", caption: { en: "the group at Grand Place", de: "die Gruppe auf der Grand Place" } },
      { src: "/static/img/site/language-tandem.jpg", caption: { en: "coffee stop, Vieux-Lille", de: "Kaffeepause in Vieux-Lille" } },
    ],
    protocol: [
      { time: "09:00", what: { en: "Meet at Aachen Hauptbahnhof, headcount, tickets handed out", de: "Treffen am Aachener Hauptbahnhof, Durchzählen und Fahrkartenverteilung" } },
      { time: "11:30", what: { en: "Arrival, guided walk: Grand Place, Vieille Bourse, cathedral", de: "Ankunft und Führung: Grand Place, Vieille Bourse und Kathedrale" } },
      { time: "13:30", what: { en: "Free time in groups, merveilleux strongly recommended", de: "Freizeit in Gruppen, Merveilleux sehr zu empfehlen" } },
      { time: "18:15", what: { en: "Meet at the station, second headcount, one sprint, all aboard", de: "Treffen am Bahnhof, noch einmal durchzählen, ein kurzer Sprint und alle sind im Zug" } },
    ],
    dishes: [],
    documents: [
      { title: { en: "Lille day plan", de: "Tagesplan für Lille" }, type: "PDF", info: { en: "route, meeting points, emergency numbers", de: "Weg, Treffpunkte und Notfallnummern" } },
      { title: { en: "Trip photo set", de: "Fotos des Ausflugs" }, type: "Slides", info: { en: "48 photos from the group", de: "48 Fotos der Gruppe" } },
    ],
  },
};

/** Records grouped by archive format, in display order. */
export function recordsFor(formatKey: string): EditionRecord[] {
  return Object.values(EDITION_RECORDS).filter((record) => record.formatKey === formatKey);
}
