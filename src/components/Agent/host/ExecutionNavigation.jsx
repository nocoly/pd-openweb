import { useEffect } from 'react';
import { subscribeExecutionNavigation } from './executionObjectNavigation';

export default function ExecutionNavigation() {
  useEffect(() => subscribeExecutionNavigation(), []);
  return null;
}
