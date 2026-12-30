import React from 'react';
import { createRoot } from 'react-dom/client';
import qs from 'query-string';
import NodeShare from '../common/NodeShare';
import '../main.css';

const { projectId } = qs.parse(location.search.slice(1));
const root = createRoot(document.getElementById('app'));

root.render(<NodeShare projectId={projectId} />);
