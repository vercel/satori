import type { NextApiRequest, NextApiResponse } from 'next'

import { llmsFullTxt, llmsTxt, originOf, send } from '../../../utils/agents'

/** `/llms.txt` and, with `?full`, `/llms-full.txt`. */
export default function handler(req: NextApiRequest, res: NextApiResponse) {
  const origin = originOf(req)
  send(
    res,
    req.query.full !== undefined ? llmsFullTxt(origin) : llmsTxt(origin),
    'text/plain'
  )
}
