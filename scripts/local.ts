import {createGatewayServer,loadConfig} from '../server.ts'
import {resolve} from 'node:path'
const gateway=createGatewayServer(loadConfig(resolve('netlify/server/config.yaml')))
gateway.server.listen(Number(process.env.PORT ?? 3000),process.env.HOST ?? '127.0.0.1',()=>void gateway.start())
