std:module{
    public static sync array:class<T>{
        private unstatic sync data:T[];
        private unstatic sync index:number;
        public unstatic sync constructor:void(){
            this.data=[];
            this.index=0;
        }
        public unstatic sync constructor:void(data:T[]){
            this.data=data;
            this.index=0;
            for(i:data)
                this.index++;
        }
        public unstatic sync constructor:void(data:array<T>){
            this=data;
        }
        public unstatic sync
        operation = (data:T[])=>array<T>&{
            return new array<T>(data);
        }
        operation = (data:T[],air:number)=>array<T>&{
            return new array<T>(data);
        }
        operation = (data:array<T>)=>array<T>&{
            return new array<T>(data);
        }
        operation = (data:array<T>,air:number)=>array<T>&{
            return new array<T>(data);
        }
        cast array<T>& ()=>array<T>&{
            return this;
        }
        public unstatic sync size:number(){
            return this.index;
        }
        operation [] (index:number)=>T&{
            if(index<0||index>=this.index)throw "index out of range";
            return this.data[index];
        }
        public unstatic sync push(data:T){
            this.data[this.index++]=data;
        }
        public unstatic sync pop():T{
            var ret:T=this.data[this.index-1];
            if(this.index==0)
                return null;
            this.data[--this.index]=null;
            return ret;
        }
        public unstatic sync filter(cond:(item:T,index:number)=>boolean):array<T>{
            var ret:array<T> = new array<T>();
            for(i:this.data)
                if(cond(i,this.index))
                    ret.push(i);
            return ret;
        }
        public unstatic sync filter(cond:(item:T)=>boolean):array<T>{
            var ret:array<T> = new array<T>();
            for(i:this.data)
                if(cond(i))
                    ret.push(i);
            return ret;
        }
        public unstatic sync clear(){
            this.data=[];
            this.index=0;
        }
    }
}