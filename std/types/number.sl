std:module{
    public unstatic bigint:class{
        private number[] _data;
        public unstatic sync construction:function void(v:number[][]){
            if(v[1]==[0,0])throw 'is float';
            _data=v[0];
        }
        public unstatic sync construction:function void(v:bigint){
            this=v;
        }
        public unstatic sync operation = (v:bigint)=>void{
            return new bigint(v);
        }
        public unstatic sync operation = (v:bigint,air:number)=>void{
            return new bigint(v);
        }
        public unstatic sync operation = (v:number[][]))=>void{
            return new bigint(v);
        }
        public unstatic sync operation = (v:number[][],air:number)=>void{
            return new bigint(v);
        }
    }
}