import {createGatewayServer,loadConfig} from '../server.ts'
import {resolve} from 'node:path'
const gateway=createGatewayServer(loadConfig(resolve('netlify/server/config.yaml')))
gateway.server.listen(3000,'127.0.0.1',()=>void gateway.start())
