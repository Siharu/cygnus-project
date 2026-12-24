// Local coordinates for the rear tarn and its accessible dry drinking bank.
// Kept separate from arena renderer so the encounter simulation shares sites.
export const SECRET_POND_LOCAL=Object.freeze({x:.8,z:-21.2,rx:7.6,rz:4.7});
export const SECRET_POND_BANK_LOCAL=Object.freeze({x:.8,z:-14.2});
export function secretPondSites(center){
 return {water:{x:center.x+SECRET_POND_LOCAL.x,z:center.z+SECRET_POND_LOCAL.z},bank:{x:center.x+SECRET_POND_BANK_LOCAL.x,z:center.z+SECRET_POND_BANK_LOCAL.z}};
}
