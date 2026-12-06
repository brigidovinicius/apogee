import {apiOperationPolicy} from './openai-routing.mjs';
import {Blocked,fail} from './policy.mjs';
import {openAIProvider} from './provider.mjs';

// Each adapter owns credentials, reservation policy and transport. Editorial
// scheduling consumes the same reservation and outcome contract for every API.
const adapters=new Map([
  ['openai',({config,env,identity,fetcher})=>{
    const dispatch=openAIProvider({apiKey:env.BLOG_OPENAI_API_KEY??env.OPENAI_API_KEY,identity,fetcher});
    return {
      id:'openai_api',
      dispatch,
      researchPolicy:()=>apiOperationPolicy(config.policy,config.openai,'comparison'),
      checkResearch:store=>store.checkAPIResearchBudget(config,identity),
      reserve:async(store,method,options,kind)=>{
        const policy=apiOperationPolicy(config.policy,config.openai,kind);
        const circuit=await store.apiCircuit();
        if(circuit.blocked)fail(circuit.reason==='openai_disabled'?'openai_disabled':'openai_circuit_open');
        return store[method]({...options,policy});
      },
    };
  }],
]);

export function apiProviderSelection(name){
  if(name===undefined)return null;
  if(!adapters.has(name))fail('api_provider_unsupported');
  return name;
}

export function createApiProvider(name,options){
  const selected=apiProviderSelection(name);
  if(!selected)return null;
  try{return adapters.get(selected)(options);}
  catch(error){
    if(!(error instanceof Blocked)||error.code!=='credentials_missing')throw error;
    return null;
  }
}
