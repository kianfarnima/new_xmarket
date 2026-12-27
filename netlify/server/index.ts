import { onStart, onShutdown } from '@netlify/server'
import { createGatewayServer, loadConfig } from '../../server.ts'
import { join } from 'node:path'

const cfg=loadConfig(join(import.meta.dirname,'config.yaml'))
delete cfg.storage
for(const name of ['csv','bloomberg','simulator']){
  if(cfg.adapters?.[name])cfg.adapters[name].enabled=false
}
const gateway=createGatewayServer(cfg)
onStart(async()=>{await gateway.start()})
onShutdown(async()=>{
  gateway.stop()
  for(const client of gateway.wss.clients)client.close(1012)
})
export const config={path:['/api/*','/ws'],includedFiles:['./config.yaml']}
export default gateway.server
