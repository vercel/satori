import type { NextApiRequest, NextApiResponse } from 'next'

import { originOf, send, specMarkdown } from '../../../utils/agents'

/** `/spec.md`: the spec of Satori's CSS extensions, as Markdown. */
export default function handler(req: NextApiRequest, res: NextApiResponse) {
  send(res, specMarkdown(originOf(req)))
}
