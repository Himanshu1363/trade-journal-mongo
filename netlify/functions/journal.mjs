import {privateEndpoint} from '../../server/netlify.js'
import {journal} from '../../server/journal.js'

export default privateEndpoint(journal)
export const config={path:'/api/journal'}
