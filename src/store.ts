import { create } from 'zustand';

interface User {
  id: string;
  email: string;
  name: string;
  role: 'USER' | 'ADMIN';
}

interface AppState {
  user: User | null;
  setUser: (user: User | null) => void;
  checklistTemplate: any[];
  setChecklistTemplate: (template: any[]) => void;
  theme: 'light' | 'dark';
  setTheme: (theme: 'light' | 'dark') => void;
  language: 'es' | 'en';
  setLanguage: (lang: 'es' | 'en') => void;
}

export const useAppStore = create<AppState>((set) => ({
  user: null,
  setUser: (user) => set({ user }),
  checklistTemplate: [],
  setChecklistTemplate: (checklistTemplate) => set({ checklistTemplate }),
  theme: 'light',
  setTheme: (theme) => set({ theme }),
  language: 'es',
  setLanguage: (language) => set({ language }),
}));
