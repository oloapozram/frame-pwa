import { create } from "zustand";

interface TrainingUIState {
  expandedId: string | null;
  setExpanded: (id: string | null) => void;
  toggle: (id: string) => void;
}

export const useTrainingUI = create<TrainingUIState>((set, get) => ({
  expandedId: null,
  setExpanded: (id) => set({ expandedId: id }),
  toggle: (id) => set({ expandedId: get().expandedId === id ? null : id }),
}));
