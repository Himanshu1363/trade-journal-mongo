import {privateEndpoint} from '../../server/netlify.js'
import {photo} from '../../server/photo.js'

export default privateEndpoint(photo,true)
export const config={path:'/api/photo'}
