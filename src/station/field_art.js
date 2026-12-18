// Worn pry bar, canteen, hiking boot and a marked Husk file.
const marks = [
  ['........www..','.......wssw..','......ws..s..','.....ws......','....ws.......','...rs........','..rr.........','.sr..........','.ss..........','.rs..........','.ws..........','..ww.........'],
  ['.....www.....','.....sds.....','....sssss....','...whhhhhs...','..whhhsdhhs..','..whhhsdhhs..','..whhhsdhhs..','..whhhsdhhs..','..whhhsdhhs..','..shhhsdhhs..','...sssssss...','.............'],
  ['..sss........','..hwwss......','..hhhsw......','..hhhsw......','..hshhsw.....','..hshhhsw....','..shhhhhswww.','.shhsshhhhhs.','.sssssssssss.','.wwwwwwwwwww.','.ss.ss.ss.ss.','.............'],
  ['..ssssss.....','.swwwwwwss...','.swhhhhhhhs..','.swhddddhhs..','.swhdwwdhhs..','.swhddddhhs..','.swhhddhhhs..','.swhddddhhs..','.swhhhhhhhs..','.swhrrrrrrs..','.ssssssssss..','.............']
];
const palette={w:'#d2cebb',s:'#666e6e',d:'#252b2c',r:'#c66644'};
export function paintBadge(canvas,index) {
  const g=canvas.getContext('2d');
  marks[index].forEach((row,y)=>[...row].forEach((pixel,x)=>{
    if(pixel==='.') return;
    g.fillStyle=palette[pixel] || canvas.dataset.ink;
    g.fillRect(x,y,1,1);
  }));
}
