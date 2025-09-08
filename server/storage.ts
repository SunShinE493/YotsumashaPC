import { 
  type VocabularyWord, 
  type InsertVocabularyWord,
  type StudySession,
  type InsertStudySession,
  type WordProgress,
  type InsertWordProgress
} from "@shared/schema";
import { randomUUID } from "crypto";

export interface IStorage {
  // Vocabulary Words
  getVocabularyWords(userId: string): Promise<VocabularyWord[]>;
  getVocabularyWordsInRange(userId: string, start: number, end: number): Promise<VocabularyWord[]>;
  createVocabularyWord(userId: string, word: InsertVocabularyWord): Promise<VocabularyWord>;
  createVocabularyWords(userId: string, words: InsertVocabularyWord[]): Promise<VocabularyWord[]>;
  clearVocabularyWords(userId: string): Promise<void>;
  
  // Study Sessions
  createStudySession(userId: string, session: InsertStudySession): Promise<StudySession>;
  getStudySession(userId: string, id: string): Promise<StudySession | undefined>;
  updateStudySession(userId: string, id: string, updates: Partial<StudySession>): Promise<StudySession | undefined>;
  
  // Word Progress
  createWordProgress(userId: string, progress: InsertWordProgress): Promise<WordProgress>;
  getWordProgressBySession(userId: string, sessionId: string): Promise<WordProgress[]>;
  getReviewWords(userId: string): Promise<(WordProgress & { word: VocabularyWord })[]>;
  updateWordProgress(userId: string, id: string, updates: Partial<WordProgress>): Promise<WordProgress | undefined>;
}

export class MemStorage implements IStorage {
  private userVocabularyWords: Map<string, Map<string, VocabularyWord>> = new Map();
  private userStudySessions: Map<string, Map<string, StudySession>> = new Map();
  private userWordProgress: Map<string, Map<string, WordProgress>> = new Map();


  private getVocabularyWordsMap(userId: string): Map<string, VocabularyWord> {
    if (!this.userVocabularyWords.has(userId)) {
      this.userVocabularyWords.set(userId, new Map());
    }
    return this.userVocabularyWords.get(userId)!;
  }

  private getStudySessionsMap(userId: string): Map<string, StudySession> {
    if (!this.userStudySessions.has(userId)) {
      this.userStudySessions.set(userId, new Map());
    }
    return this.userStudySessions.get(userId)!;
  }

  private getWordProgressMap(userId: string): Map<string, WordProgress> {
    if (!this.userWordProgress.has(userId)) {
      this.userWordProgress.set(userId, new Map());
    }
    return this.userWordProgress.get(userId)!;
  }

  async getVocabularyWords(userId: string): Promise<VocabularyWord[]> {
    return Array.from(this.getVocabularyWordsMap(userId).values()).sort((a, b) => a.word.localeCompare(b.word));
  }

  async getVocabularyWordsInRange(userId: string, start: number, end: number): Promise<VocabularyWord[]> {
    const allWords = Array.from(this.getVocabularyWordsMap(userId).values()).sort((a, b) => a.word.localeCompare(b.word));
    return allWords.slice(start - 1, end);
  }

  async createVocabularyWord(userId: string, insertWord: InsertVocabularyWord): Promise<VocabularyWord> {
    const id = randomUUID();
    const word: VocabularyWord = {
      ...insertWord,
      id,
      category: insertWord.category || null,
      example: insertWord.example || null,
      difficulty: insertWord.difficulty || null,
      createdAt: new Date(),
    };
    this.getVocabularyWordsMap(userId).set(id, word);
    return word;
  }

  async createVocabularyWords(userId: string, insertWords: InsertVocabularyWord[]): Promise<VocabularyWord[]> {
    const words: VocabularyWord[] = [];
    for (const insertWord of insertWords) {
      const word = await this.createVocabularyWord(userId, insertWord);
      words.push(word);
    }
    return words;
  }

  async clearVocabularyWords(userId: string): Promise<void> {
    this.getVocabularyWordsMap(userId).clear();

  }

  async createStudySession(userId: string, insertSession: InsertStudySession): Promise<StudySession> {
    const id = randomUUID();
    const session: StudySession = {
      ...insertSession,
      id,
      correctCount: 0,
      incorrectCount: 0,
      isCompleted: false,
      createdAt: new Date(),
    };
    this.getStudySessionsMap(userId).set(id, session);
    return session;
  }

  async getStudySession(userId: string, id: string): Promise<StudySession | undefined> {
    return this.getStudySessionsMap(userId).get(id);
  }

  async updateStudySession(userId: string, id: string, updates: Partial<StudySession>): Promise<StudySession | undefined> {
    const sessions = this.getStudySessionsMap(userId);
    const session = sessions.get(id);
    if (!session) return undefined;
    
    const updatedSession = { ...session, ...updates };
    sessions.set(id, updatedSession);
    return updatedSession;
  }

  async createWordProgress(userId: string, insertProgress: InsertWordProgress): Promise<WordProgress> {
    const id = randomUUID();
    const progress: WordProgress = {
      ...insertProgress,
      id,
      wordId: insertProgress.wordId || null,
      sessionId: insertProgress.sessionId || null,
      attempts: insertProgress.attempts || 1,
      lastStudied: new Date(),
    };
    this.getWordProgressMap(userId).set(id, progress);
    return progress;
  }

  async getWordProgressBySession(userId: string, sessionId: string): Promise<WordProgress[]> {
    return Array.from(this.getWordProgressMap(userId).values()).filter(p => p.sessionId === sessionId);
  }

  async getReviewWords(userId: string): Promise<(WordProgress & { word: VocabularyWord })[]> {
    const reviewProgress = Array.from(this.getWordProgressMap(userId).values())
      .filter(p => !p.isRemembered)
      .sort((a, b) => (b.attempts || 0) - (a.attempts || 0));
    
    const result: (WordProgress & { word: VocabularyWord })[] = [];
    const vocabularyWordsMap = this.getVocabularyWordsMap(userId);
    for (const progress of reviewProgress) {
      const word = vocabularyWordsMap.get(progress.wordId!);
      if (word) {
        result.push({ ...progress, word });
      }
    }
    return result;
  }

  async updateWordProgress(userId: string, id: string, updates: Partial<WordProgress>): Promise<WordProgress | undefined> {
    const progressMap = this.getWordProgressMap(userId);
    const progress = progressMap.get(id);
    if (!progress) return undefined;
    
    const updatedProgress = { 
      ...progress, 
      ...updates,
      lastStudied: new Date()
    };
    progressMap.set(id, updatedProgress);
    return updatedProgress;
  }
}

export const storage = new MemStorage();
