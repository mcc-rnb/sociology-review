import api from '../../worker/index.mjs';

export async function onRequest(context) {
  return api.fetch(context.request, context.env);
}
