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
];
