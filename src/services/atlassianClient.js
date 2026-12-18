/**
 * Thin Atlassian product REST client wrapping `@forge/api` so handlers stay
 * testable and decoupled from raw HTTP/route mechanics.
 */

const JSON_HEADERS = {
  Accept: 'application/json',
  'Content-Type': 'application/json',
};

/**
 * Reads an HTTP response body safely as JSON (falling back to text).
 *
 * @param {Response} response
 * @returns {Promise<unknown>}
 */
async function parseResponseBody(response) {
  const text = await response.text();
  if (!text) return null;
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

/**
 * Creates an Atlassian API client bound to a Forge `@forge/api` instance.
 *
 * @param {{ api: any, route: any }} forgeApi
 */
export function createAtlassianClient({ api, route }) {
  /**
   * Executes a request as the active user (`asUser()`).
   *
   * @param {'jira'|'confluence'} product
   * @param {unknown} pathRoute
   * @param {RequestInit} [options]
   */
  async function requestAsUser(product, pathRoute, options = {}) {
    const client = api.asUser();
    const response =
      product === 'jira'
        ? await client.requestJira(pathRoute, { headers: JSON_HEADERS, ...options })
        : await client.requestConfluence(pathRoute, { headers: JSON_HEADERS, ...options });

    const data = await parseResponseBody(response);
    if (!response.ok) {
      const detail = typeof data === 'string' ? data : JSON.stringify(data);
      const err = new Error(`Atlassian ${product} API ${response.status}: ${detail}`);
      err.status = response.status;
      err.data = data;
      throw err;
    }

    return data;
  }

  return {
    /**
     * Fetches a Jira issue including standard, custom, and link fields.
     *
     * @param {string} issueKey
     */
    async getIssue(issueKey) {
      return requestAsUser('jira', route`/rest/api/3/issue/${issueKey}?expand=names`);
    },

    /**
     * Fetches remote links (including linked Confluence pages) for a Jira issue.
     *
     * @param {string} issueKey
     */
    async getIssueRemoteLinks(issueKey) {
      return requestAsUser('jira', route`/rest/api/3/issue/${issueKey}/remotelink`);
    },

    /**
     * Fetches a Confluence page in storage format via Confluence REST API v2,
     * falling back to v1 content endpoint if v2 returns 404.
     *
     * @param {string} pageId
     */
    async getConfluencePage(pageId) {
      try {
        const page = await requestAsUser(
          'confluence',
          route`/wiki/api/v2/pages/${pageId}?body-format=storage`
        );
        return {
          id: String(page.id || pageId),
          title: page.title || `Page ${pageId}`,
          storageHtml: page.body?.storage?.value || '',
          url: page._links?.webui ? `/wiki${page._links.webui}` : undefined,
        };
      } catch (err) {
        if (err.status !== 404) throw err;
        const pageV1 = await requestAsUser(
          'confluence',
          route`/wiki/rest/api/content/${pageId}?expand=body.storage`
        );
        return {
          id: String(pageV1.id || pageId),
          title: pageV1.title || `Page ${pageId}`,
          storageHtml: pageV1.body?.storage?.value || '',
          url: pageV1._links?.webui ? `/wiki${pageV1._links.webui}` : undefined,
        };
      }
    },

    /**
     * Searches Confluence for migration or compliance guide pages using CQL.
     *
     * @param {string} searchTerms
     */
    async searchConfluenceGuides(searchTerms) {
      const cql = `type = page AND text ~ "${searchTerms.replace(/"/g, '')}"`;
      const data = await requestAsUser(
        'confluence',
        route`/wiki/rest/api/content/search?cql=${cql}&limit=3&expand=body.storage`
      );
      const results = Array.isArray(data?.results) ? data.results : [];
      return results.map((page) => ({
        id: String(page.id),
        title: page.title || `Page ${page.id}`,
        storageHtml: page.body?.storage?.value || '',
        url: page._links?.webui ? `/wiki${page._links.webui}` : undefined,
      }));
    },

    /**
     * Posts an Atlassian Document Format (ADF) comment to a Jira issue.
     *
     * @param {string} issueKey
     * @param {object} adfDocument
     */
    async addIssueComment(issueKey, adfDocument) {
      return requestAsUser('jira', route`/rest/api/3/issue/${issueKey}/comment`, {
        method: 'POST',
        body: JSON.stringify({ body: adfDocument }),
      });
    },
  };
}
