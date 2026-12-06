std:module{
    public static sync array:class<T>{
        public unstatic sync data:@T[];
        public unstatic sync index:number;
        public unstatic sync constructor:void(){
            this.data=[];
            this.index=0;
        }
        public unstatic sync constructor:void(data:@T[]){
            this.data=[];
            this.index=0;
            foreach(i:data){
                this.data[this.index]=i;
                this.index=this.index+1;
            }
        }
        public unstatic sync constructor:void(data:array<@T>){
            this.data=[];
            this.index=0;
            foreach(i:data.data){
                this.data[this.index]=i;
                this.index=this.index+1;
            }
        }
        public unstatic sync assign: operation '=' (self:array<@T>&, data:@T[])=>array<@T>&{
            var tmp:@T[]=[];
            var k:number=0;
            foreach(x:data){
                tmp[k]=x;
                k=k+1;
            }
            self.data=tmp;
            self.index=k;
            return self;
        }
        assign: operation '=' (self:array<@T>&, data:@T[],air:number)=>array<@T>&{
            var tmp:@T[]=[];
            var k:number=0;
            foreach(x:data){
                tmp[k]=x;
                k=k+1;
            }
            self.data=tmp;
            self.index=k;
            return self;
        }
        assign: operation '=' (self:array<@T>&, data:array<@T>)=>array<@T>&{
            var tmp:@T[]=[];
            var k:number=0;
            foreach(x:data.data){
                tmp[k]=x;
                k=k+1;
            }
            self.data=tmp;
            self.index=k;
            return self;
        }
        assign: operation '=' (self:array<@T>&, data:array<@T>,air:number)=>array<@T>&{
            var tmp:@T[]=[];
            var k:number=0;
            foreach(x:data.data){
                tmp[k]=x;
                k=k+1;
            }
            self.data=tmp;
            self.index=k;
            return self;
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
            var k:number=0;
            foreach(i:this.data){
                if(cond(i,k))
                    ret.push(i);
                k=k+1;
            }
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
