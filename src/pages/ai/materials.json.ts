// Everything the AI can cite (see src/lib/materials.ts). The chat worker indexes this file
// into Vectorize once a day and searches it when answering on the asks page.
import type { APIRoute } from 'astro';
import { getMaterials } from '../../lib/materials';

export const GET: APIRoute = async () => {
  const materials = await getMaterials();
  return new Response(JSON.stringify({ generated: new Date().toISOString(), materials }), {
    headers: { 'content-type': 'application/json; charset=utf-8' },
  });
};
