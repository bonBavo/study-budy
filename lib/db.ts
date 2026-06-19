import Dexie, { type EntityTable } from 'dexie';

interface Subject {
  id?: number;
  studentId: string;
  name: string;
  creditHours: number;
  difficulty: number;
}

interface Performance {
  id?: number;
  studentId: string;
  subjectId: number;
  score: number;
  studyHours: number;
  grade?: string;
  createdAt: number;
}

interface AIPrediction {
  id?: number;
  studentId: string;
  subjectId: number;
  predictedGrade: string;
  classification: string;
  finalScore: number;
  createdAt: number;
}

interface StudyRecommendation {
  id?: number;
  studentId: string;
  subjectId: number;
  recommendedHours: number;
  classification: string;
  createdAt: number;
}

interface Student {
  id?: number;
  name: string;
  email: string;
  password?: string;
  createdAt: number;
}

const db = new Dexie('StudyBuddyDatabase') as Dexie & {
  subjects: EntityTable<Subject, 'id'>;
  performances: EntityTable<Performance, 'id'>;
  predictions: EntityTable<AIPrediction, 'id'>;
  recommendations: EntityTable<StudyRecommendation, 'id'>;
  students: EntityTable<Student, 'id'>;
};

// Schema declaration:
db.version(2).stores({
  subjects: '++id, studentId, name',
  performances: '++id, studentId, subjectId, createdAt',
  predictions: '++id, studentId, subjectId',
  recommendations: '++id, studentId, subjectId',
  students: '++id, email'
});

export type { Subject, Performance, AIPrediction, StudyRecommendation, Student };
export { db };
