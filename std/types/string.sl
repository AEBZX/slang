std:module{
    public static sync string:class{
        private unstatic sync data:number[];
        public unstatic sync length:number;
        public unstatic sync constructor:function void(data:number[]){
            this.data = data;
            var length:number=0;
            for(i:data)length++;
            delete length;
            delete data;
        }
        public unstatic sync cast number[] (data:number[])=>void{
            return this.data;
        }
        public unstatic sync operation = (data:number[],air:number)=>void{
            this=new string(data);
            delete data;
        }
        public unstatic sync operation = (data:number,air:number)=>void{
            this=new string([data]);
        }
        public unstatic sync operation = (data:number[])=>void{
            this=new string(data);
            delete data;
        }
        public unstatic sync operation = (data:number)=>void{
            this=new string([data]);
        }
        public unstatic sync operation + (data:number[])=>string{
            var ret:number[]=this.data;
            for(i:data)
                ret[this.length++]=i;
            return new string(ret);
        }
        public unstatic sync operation + (data:number)=>string{
            var ret:number[]=this.data;
            ret[this.length++]=data;
            return new string(ret);
        }
        public unstatic sync operation += (data:string)=>void{
            this=new string(this+data);
        }
        public unstatic sync operation += (data:number)=>void{
            this=new string(this+data);
        }
        public unstatic sync operation += (data:number[])=>void{
            this=new string(this+data);
        }
    }
}