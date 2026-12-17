import type { NextApiRequest, NextApiResponse } from 'next'

import { examplePage, findExample, originOf, send } from '../../../utils/agents'

/** `/examples/<id>.md`: an example and its source, as Markdown. */
export default function handler(req: NextApiRequest, res: NextApiResponse) {
  const origin = originOf(req)
  const example = findExample(String(req.query.id || ''))
  if (!example) {
    res.setHeader('Content-Type', 'text/markdown; charset=utf-8')
    res
      .status(404)
      .send(`# Not found\n\nNo example with that id. See ${origin}/llms.txt\n`)
    return
  }
  send(res, examplePage(example, origin))
}
