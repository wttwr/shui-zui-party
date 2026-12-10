export const characterIds=['chiikawa','momonga','usagi','hachiware','kuri','rakko','shisa','kani'] as const;
export type CharacterId=typeof characterIds[number];
export const characterNames:Record<CharacterId,string>={chiikawa:'吉伊卡哇',momonga:'小飞鼠',usagi:'兔兔',hachiware:'小八',kuri:'栗子馒头',rakko:'海獭',shisa:'狮萨',kani:'蟹蟹'};

export function randomAvailableAvatar(used:Iterable<string>){
 const taken=new Set(used);
 const available=characterIds.filter(id=>!taken.has(id));
 if(!available.length)throw new Error('暂时没有可用角色');
 const sample=new Uint32Array(1);crypto.getRandomValues(sample);
 return available[sample[0]%available.length];
}
