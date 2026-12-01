export type Question = {
  id: number;
  section: "listening" | "structure" | "reading";
  text: string;
  options: string[];
  answerIndex: number;
  b: number;
  topic: string;
  explanation: string;
};

export const questions: Question[] = [
  {
    id: 1,
    section: "structure",
    text: "She _____ to work every day.",
    options: ["go", "goes", "going", "gone"],
    answerIndex: 1,
    b: -1.0,
    topic: "subject-verb agreement",
    explanation: "Subjek 'She' (third-person singular) memaksa '-s' pada simple present; kunci jawaban 'goes'.",
  },
  {
    id: 2,
    section: "structure",
    text: "They _____ basketball on Saturdays.",
    options: ["plays", "playing", "to play", "play"],
    answerIndex: 3,
    b: -1.2,
    topic: "tenses",
    explanation: "Kebiasaan di 'on Saturdays' memakai simple present. Subjek jamak 'They' memakai bentuk dasar 'play', tanpa -s.",
  },
  {
    id: 3,
    section: "structure",
    text: "If it _____ tomorrow, we will stay home.",
    options: ["rain", "rained", "rains", "will rain"],
    answerIndex: 2,
    b: 0.0,
    topic: "conditionals",
    explanation: "Conditional type 1: klausa if pakai simple present ('rains'), klausa utama 'will stay'.",
  },
  {
    id: 4,
    section: "structure",
    text: "Neither of the students _____ present today.",
    options: ["have", "was", "has", "being"],
    answerIndex: 1,
    b: 0.3,
    topic: "subject-verb agreement",
    explanation: "'Neither of' diikuti kata benda jamak, tetapi secara tata bahasa dipakai dengan verba tunggal, jadi jawabannya 'was'.",
  },
  {
    id: 5,
    section: "structure",
    text: "The report _____ last week has been approved.",
    options: ["was submitted", "to submit", "submitted", "submitting"],
    answerIndex: 2,
    b: 1.0,
    topic: "relative clauses",
    explanation: "'submitted' adalah reduced relative clause (participle pasif) dari 'that was submitted'. Opsi 'was submitted' membuat kalimat punya dua kata kerja utama tanpa penghubung.",
  },
  {
    id: 6,
    section: "structure",
    text: "Anna decided to _____ and _____ her own bakery.",
    options: ["open / managing", "opens / manage", "open / manage", "opening / managed"],
    answerIndex: 2,
    b: 0.0,
    topic: "parallelism",
    explanation: "'decided to' diikuti dua infinitive bentuk dasar yang sejajar: 'open' dan 'manage'. 'opens' (third-person singular), 'opening', dan 'managed' tidak sesuai pola paralel.",
  },
  {
    id: 7,
    section: "structure",
    text: "The writer _____ novel won the award was invited to the ceremony.",
    options: ["whose", "who", "which", "what"],
    answerIndex: 0,
    b: 1.0,
    topic: "relative clauses",
    explanation: "'whose' menunjukkan kepemilikan: 'novel milik The writer'. 'who' untuk orang subjek, 'which' untuk benda, 'what' tidak dipakai sebagai relative pronoun.",
  },
  {
    id: 8,
    section: "structure",
    text: "Seldom _____ such a crowded street.",
    options: ["I have seen", "I saw", "seen have I", "have I seen"],
    answerIndex: 3,
    b: 1.2,
    topic: "inversion",
    explanation: "'Seldom' adalah adverb negatif di awal kalimat sehingga memicu inversi auxiliary + subjek: 'have I seen'. Pola 'I have seen' atau 'I saw' tidak diinversi.",
  },
  {
    id: 9,
    section: "structure",
    text: "He apologized for _____ the project late.",
    options: ["to submit", "submitting", "submit", "submitted"],
    answerIndex: 1,
    b: 1.5,
    topic: "-ing form",
    explanation: "'for' adalah preposisi, jadi kata kerja sesudahnya berbentuk gerund: 'submitting'. To-infinitive dan bentuk dasar tidak bisa dipakai setelah preposisi.",
  },
  {
    id: 10,
    section: "structure",
    text: "The plan includes not only _____ the budget but also _____ staff.",
    options: ["cutting / to hire", "to cut / hiring", "cutting / hiring", "cut / hire"],
    answerIndex: 2,
    b: 2.2,
    topic: "parallelism",
    explanation: "'not only ... but also' menuntut bentuk yang sejajar. Kedua bagian memakai gerund: 'cutting' dan 'hiring'. Pilihan lain mencampur gerund dengan to-infinitive atau bentuk dasar.",
  },
];
