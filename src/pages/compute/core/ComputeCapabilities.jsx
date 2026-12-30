import React, { createContext, useContext, useEffect, useState } from 'react';
import { Redirect } from 'react-router-dom';
import { LoadDiv } from 'ming-ui';
import { Alert, Flex } from 'ming-ui/antd-components';
import authApi from '../api/auth';

const ComputeCapabilities = createContext();
export const useComputeCapabilities = () => useContext(ComputeCapabilities);

export function ComputeCapabilitiesProvider({ children }) {
  const [capabilities, setCapabilities] = useState();
  const [error, setError] = useState();

  useEffect(() => {
    const abortController = new AbortController();
    authApi
      .getConsoleAuthConfig({}, { abortController, silent: true })
      .then(config => {
        if (!abortController.signal.aborted) setCapabilities(config.capabilities);
      })
      .catch(cause => {
        if (!abortController.signal.aborted) setError(cause);
      });
    return () => abortController.abort();
  }, []);

  const { isLocal } = window.platformENV;
  const billingEnabled = capabilities && (!isLocal || capabilities.billing);
  return (
    <ComputeCapabilities.Provider value={{ isLocal, capabilities, billingEnabled, error }}>
      <Flex vertical className="h100">
        {error && <Alert type="error" showIcon title={error.message} />}
        <div className="flex minHeight0">{children}</div>
      </Flex>
    </ComputeCapabilities.Provider>
  );
}

export function BillingGate({ children, redirectTo }) {
  const { billingEnabled, error } = useComputeCapabilities();
  if (error) return null;
  if (billingEnabled === undefined) return <LoadDiv />;
  return billingEnabled ? children : <Redirect to={redirectTo} />;
}
