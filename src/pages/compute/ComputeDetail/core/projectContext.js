import { createContext, useContext } from 'react';

export const ComputeDetailProjectContext = createContext();

export const useComputeDetailProjectId = () => useContext(ComputeDetailProjectContext);
