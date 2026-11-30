std:module{
    public static sync string:class{
        private unstatic sync data:number[];
        public unstatic sync length:number;
        public unstatic sync constructor:void(data:number[]){
            this.data = data;
            var length:number=0;
            for(i:data)length++;
        }
        public unstatic sync operation = (data:string)=>void{
            this=data;
        }
        public unstatic sync operation = (data:string,air:number)=>void{
            this=data;
        }
    }
}