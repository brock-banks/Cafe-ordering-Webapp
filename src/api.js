let csrf='';
export const setCsrf=value=>{csrf=value||'';};
export const getCsrf=()=>csrf;
export async function api(action,data,query=''){
 const response=await fetch(`api.php?action=${action}${query}`,{method:data?'POST':'GET',headers:data?{'Content-Type':'application/json','X-CSRF-Token':csrf}:{},body:data?JSON.stringify(data):undefined});
 const result=await response.json();if(!response.ok)throw Error(result.error||'Something went wrong.');return result;
}
