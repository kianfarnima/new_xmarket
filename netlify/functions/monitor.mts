import {execute} from '../../src/cognitive/agent.ts'
export default async () => {
  const result=await execute('زمان‌بندی')
  if(!result.saved)throw Error('Agent run incomplete')
}
export const config={schedule:'15 9,19 * * 1-5'}
