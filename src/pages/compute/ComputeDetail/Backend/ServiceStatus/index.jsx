import React from 'react';
import StatusTag from '../../../components/StatusTag';
import { getServiceStatus } from '../../../core/config';

const ServiceStatus = ({ app, status }) => {
  const { text, color } = getServiceStatus(status, app);
  return <StatusTag tone={color}>{text}</StatusTag>;
};

export default ServiceStatus;
