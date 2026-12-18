import api, { route } from '@forge/api';
import { createHandlers } from './handlers.js';
import { createAtlassianClient } from './services/atlassianClient.js';

const defaultClient = createAtlassianClient({ api, route });
const defaultHandlers = createHandlers(defaultClient);

export const checkCompliance = defaultHandlers.checkCompliance;
export const getDependencies = defaultHandlers.getDependencies;
export const postComment = defaultHandlers.postComment;
