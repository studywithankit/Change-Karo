"use client";

import {
  createContext,
  useContext,
  useMemo,
  useState,
  type Dispatch,
  type ReactNode,
  type SetStateAction,
} from "react";

type FileStore = {
  editorFile: File | null;
  setEditorFile: (file: File | null) => void;
  files: File[];
  addFiles: (incoming: File[]) => void;
  setFiles: Dispatch<SetStateAction<File[]>>;
  clear: () => void;
};

const FileStoreContext = createContext<FileStore | null>(null);

export function FileStoreProvider({ children }: { children: ReactNode }) {
  const [files, setFiles] = useState<File[]>([]);
  const [editorFile, setEditorFile] = useState<File | null>(null);

  const value = useMemo<FileStore>(
    () => ({
      files,
      editorFile, setEditorFile,
      addFiles: (incoming: File[]) => setFiles((current) => [...current, ...incoming]),
      setFiles,
      clear: () => setFiles([]),
    }),
    [files, editorFile],
  );

  return <FileStoreContext.Provider value={value}>{children}</FileStoreContext.Provider>;
}

export function useFileStore(): FileStore {
  const context = useContext(FileStoreContext);
  if (!context) throw new Error("useFileStore must be used inside FileStoreProvider");
  return context;
}
