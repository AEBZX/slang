std:module{
    public static sync array:class<T>{
        public unstatic sync data:@T[];
        public unstatic sync index:number;
        public unstatic sync constructor:void(){
            this.data=[];
            this.index=0;
        }
        public unstatic sync constructor:void(data:@T[]){
            this.data=data;
            this.index=0;
            foreach(i:data)
                this.index++;
        }
        public unstatic sync constructor:void(data:array<@T>){
            this.data=data.data;
            this.index=data.index;
        }
        public unstatic sync assign: operation '=' (self:array<@T>&, data:@T[])=>array<@T>&{
            return new array<@T>(data);
        }
        assign: operation '=' (self:array<@T>&, data:@T[],air:number)=>array<@T>&{
            return new array<@T>(data);
        }
        assign: operation '=' (self:array<@T>&, data:array<@T>)=>array<@T>&{
            return new array<@T>(data);
        }
        assign: operation '=' (self:array<@T>&, data:array<@T>,air:number)=>array<@T>&{
            return new array<@T>(data);
        }
        public unstatic sync size:number(){
            return this.index;
        }
        at: operation [] (self:array<@T>&, index:number)=>@T{
            if(index<0)throw "index out of range";
            if(!(index<this.index))throw "index out of range";
            return this.data[index];
        }
        public unstatic sync push:void(data:@T){
            this.data[this.index]=data;
            this.index=this.index+1;
        }
        public unstatic sync pop:@T(){
            if(this.index==0)
                return null;
            var ret:@T=this.data[this.index-1];
            this.index=this.index-1;
            this.data[this.index]=null;
            return ret;
        }
        public unstatic sync filter:array<@T>(cond:(item:@T,index:number)=>boolean){
            var ret:array<@T> = new array<@T>();
            foreach(i:this.data)
                if(cond(i,this.index))
                    ret.push(i);
            return ret;
        }
        public unstatic sync filter:array<@T>(cond:(item:@T)=>boolean){
            var ret:array<@T> = new array<@T>();
            foreach(i:this.data)
                if(cond(i))
                    ret.push(i);
            return ret;
        }
        public unstatic sync clear:void(){
            this.data=[];
            this.index=0;
        }
    }
}
