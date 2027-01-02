import {backroomSaveAllowed} from '../backrooms_layout.js';
// One normal checkpoint rule. It is independent of diagnostic display prefs.
export function checkpointReason(s,a,{danger=false,pursuit=false,exitDanger=false,sandbox=false}={}){
 if(!backroomSaveAllowed(a?.map))return 'No checkpoint can be made here. Load a previous save to leave.';
 if(s.restoreFailed||s.loading)return 'The current saved section has not been restored safely. Existing saves will be kept.';
 if(sandbox)return 'Developer sandbox progress cannot be saved.';
 if(!s.begun||s.beginning||s.leaving||s.intro||!a?.started||a.busy||a.fainted||a.rope)return 'Wait until the current action is finished and you are on safe ground.';
 if(danger||pursuit||exitDanger)return 'Get away from the danger before making a new checkpoint.';
 return '';
}
