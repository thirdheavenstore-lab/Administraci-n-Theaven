import {getStore} from '@netlify/blobs';
import {makeHandler} from '../../lib/app.mjs';
export default (req)=>makeHandler(
 getStore({name:'administracion-theaven-v1',consistency:'strong'}),
 {admin:process.env.ADMIN_CLAVE,partner:process.env.SOCIO_CLAVE}
)(req);
