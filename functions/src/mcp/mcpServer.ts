import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import {
  NotFoundError,
  UserContext,
  getCampSite,
  getCampSitePictures,
  getStandPhotos,
  listCampSites,
  searchStands,
} from './pitchData.js';

/**
 * Builds the MCP server for ONE signed-in user.
 *
 * `ctx` (the user's uid) is fixed when the server is built, from the verified login.
 * No tool has a "user" argument, so Claude cannot ask for someone else's data.
 * All tools are read-only.
 */
export function buildMcpServer(ctx: UserContext): McpServer {
  const server = new McpServer(
    { name: 'pitchperfect', version: '0.1.0' },
    {
      instructions:
        "The user's own notes on South African camp sites and the individual stands (pitches) at each. " +
        'Ratings are 0-5 stars, the user\'s own opinion. shadePercent is 0-100. costPerNight is in South ' +
        'African Rand (ZAR). width and length are as the user entered them (normally metres). Start with ' +
        'list_camp_sites or search_stands; use ids from those results for the other tools.',
    },
  );

  const json = (data: unknown) => ({
    content: [{ type: 'text' as const, text: JSON.stringify(data, null, 2) }],
  });
  const notFound = (err: unknown) => {
    if (err instanceof NotFoundError) {
      return { isError: true, content: [{ type: 'text' as const, text: err.message }] };
    }
    throw err;
  };
  const siteId = z.string().min(1).describe('Camp site id, from list_camp_sites or search_stands');

  server.registerTool(
    'list_camp_sites',
    {
      title: 'List camp sites',
      description:
        "All of the user's camp sites with contact details, location, and a summary of their stands " +
        '(count, best and average rating, cheapest and dearest per night). Optionally filter by province ' +
        "or name. Use first for 'which camp sites do I have', 'sites in the Western Cape', or to find a site id.",
      inputSchema: {
        province: z.string().optional().describe("Only sites whose province contains this text, e.g. 'Western Cape'"),
        nameContains: z.string().optional().describe('Only sites whose name contains this text'),
      },
      annotations: { readOnlyHint: true },
    },
    async (args) => json(await listCampSites(ctx, args)),
  );

  server.registerTool(
    'get_camp_site',
    {
      title: 'Camp site with all stands',
      description:
        "One camp site's full details plus every stand there (number, rating, shade, cost per night, size, " +
        "notes, photo count), best rated first. Use for 'tell me about <site>' or 'which stand should I book at <site>'.",
      inputSchema: { siteId },
      annotations: { readOnlyHint: true },
    },
    async (args) => getCampSite(ctx, args.siteId).then(json, notFound),
  );

  server.registerTool(
    'search_stands',
    {
      title: 'Search stands',
      description:
        'Stands across ALL camp sites (or one site / province), each with its camp site name and id. Filter by ' +
        'minimum rating, shade, size, maximum cost, or text in the notes; sort by rating (default), cost or shade. ' +
        "Use for 'best stands anywhere', 'shady stands under R400', 'stands big enough for a caravan'.",
      inputSchema: {
        siteId: siteId.optional(),
        province: z.string().optional().describe('Only stands at sites in this province (partial match)'),
        minRating: z.number().min(0).max(5).optional().describe('Minimum star rating (0-5)'),
        minShadePercent: z.number().min(0).max(100).optional(),
        maxCostPerNight: z.number().min(0).optional().describe('Maximum cost per night in Rand'),
        minWidth: z.number().min(0).optional(),
        minLength: z.number().min(0).optional(),
        notesContain: z.string().optional().describe('Text to find in the notes or stand number (case-insensitive)'),
        sortBy: z.enum(['rating', 'cost', 'shade']).optional().describe('Default: rating, best first'),
        limit: z.number().int().min(1).max(500).optional().describe('Max rows to return (default 100)'),
      },
      annotations: { readOnlyHint: true },
    },
    async (args) => searchStands(ctx, args).then(json, notFound),
  );

  server.registerTool(
    'get_stand_photos',
    {
      title: 'Stand photos',
      description: "The photos the user took of one stand (up to 3). Use when asked to show or describe a stand's photos.",
      inputSchema: { siteId, standId: z.string().min(1).describe('Stand id, from get_camp_site or search_stands') },
      annotations: { readOnlyHint: true },
    },
    async (args) => {
      try {
        const r = await getStandPhotos(ctx, args.siteId, args.standId);
        const label = `${r.campSite}, stand ${r.standNumber}: ${r.photos.length} photo(s)`;
        return {
          content: [
            { type: 'text' as const, text: label },
            ...r.photos.map((p) => ({ type: 'image' as const, data: p.data, mimeType: p.mimeType })),
          ],
        };
      } catch (err) {
        return notFound(err);
      }
    },
  );

  server.registerTool(
    'get_camp_site_layout',
    {
      title: 'Camp site layout map',
      description:
        "The camp site's layout map (the image showing where the stands are) and its logo, if the user saved them. " +
        "Use for 'where is stand X', 'show me the layout of <site>'.",
      inputSchema: { siteId },
      annotations: { readOnlyHint: true },
    },
    async (args) => {
      try {
        const r = await getCampSitePictures(ctx, args.siteId);
        const content: ({ type: 'text'; text: string } | { type: 'image'; data: string; mimeType: string })[] = [];
        content.push({ type: 'text', text: r.layout ? `${r.campSite}: layout map` : `${r.campSite} has no layout map saved.` });
        if (r.layout) content.push({ type: 'image', ...r.layout });
        if (r.logo) content.push({ type: 'text', text: 'Logo:' }, { type: 'image', ...r.logo });
        return { content };
      } catch (err) {
        return notFound(err);
      }
    },
  );

  return server;
}
