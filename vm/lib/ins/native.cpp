#include"instruction.h"
static char32_t number_to_char32(uint32_t n) {
    uint8_t bytes[4];
    int len = 0;
    if (n == 0) return U'\0';
    uint32_t tmp = n;
    while (tmp > 0 && len < 4) {
        bytes[len++] = static_cast<uint8_t>(tmp % 256);
        tmp /= 256;
    }
    for (int i = 0; i < len / 2; ++i) {
        uint8_t t = bytes[i];
        bytes[i] = bytes[len - 1 - i];
        bytes[len - 1 - i] = t;
    }
    uint32_t cp = 0;
    if (len == 1)
        cp = bytes[0];
    else if (len == 2)
        cp = ((bytes[0] & 0x1F) << 6) | (bytes[1] & 0x3F);
    else if (len == 3)
        cp = ((bytes[0] & 0x0F) << 12) | ((bytes[1] & 0x3F) << 6) | (bytes[2] & 0x3F);
    else if (len == 4)
        cp = ((bytes[0] & 0x07) << 18) | ((bytes[1] & 0x3F) << 12)|((bytes[2] & 0x3F) << 6) | (bytes[3] & 0x3F);
    if (cp > 0x10FFFF || (cp >= 0xD800 && cp <= 0xDFFF))
        throw std::invalid_argument("invalid Unicode code point");
    return static_cast<char32_t>(cp);
}
static uint32_t char_to_number(char32_t ch) {
    uint32_t cp = static_cast<uint32_t>(ch);
    if (cp > 0x10FFFF || (cp >= 0xD800 && cp <= 0xDFFF))
        throw std::invalid_argument("invalid Unicode code point");
    uint8_t bytes[4];
    int len = 0;
    if (cp <= 0x7F) {
        bytes[0] = static_cast<uint8_t>(cp);
        len = 1;
    } else if (cp <= 0x7FF) {
        bytes[0] = static_cast<uint8_t>(0xC0 | (cp >> 6));
        bytes[1] = static_cast<uint8_t>(0x80 | (cp & 0x3F));
        len = 2;
    } else if (cp <= 0xFFFF) {
        bytes[0] = static_cast<uint8_t>(0xE0 | (cp >> 12));
        bytes[1] = static_cast<uint8_t>(0x80 | ((cp >> 6) & 0x3F));
        bytes[2] = static_cast<uint8_t>(0x80 | (cp & 0x3F));
        len = 3;
    } else {
        bytes[0] = static_cast<uint8_t>(0xF0 | (cp >> 18));
        bytes[1] = static_cast<uint8_t>(0x80 | ((cp >> 12) & 0x3F));
        bytes[2] = static_cast<uint8_t>(0x80 | ((cp >> 6) & 0x3F));
        bytes[3] = static_cast<uint8_t>(0x80 | (cp & 0x3F));
        len = 4;
    }
    uint32_t n = 0;
    for (int i = 0; i < len; ++i)
        n = n * 256 + bytes[i];
    return n;
}
std::string array_to_string(runtime::Runtime* rt,data::reg& reg)
{
    std::string ret;
    for (int i=0;i<reg.offset.size();i++)
        ret+=number_to_char32(reg_data(reg.offset[i]).value);
    return ret;
}
void string_to_array(runtime::Runtime* rt,uint32_t start,std::string& str)
{
    for (int i=0;i<str.size();i++)
        reg_data(start+i).value=char_to_number(str[i]);
}
void write_array(runtime::Runtime* rt,data::reg& reg,int start,int size)
{
    for (int i=0;i<size;i++)
        reg.offset[i]=start+i;
}
void add_string(runtime::Runtime* rt,data::reg& reg,std::string str)
{
    uint32_t start=rt->father->memory.malloc(str.size());
    string_to_array(rt,start,str);
    write_array(rt,reg,start,str.size());
}
void in(runtime::Runtime*rt,data::reg& p1,data::reg& p2)
{
    switch (p1.value)
    {
    case 0:
        {
            util::print(array_to_string(rt,p2));
            break;
        }
    case 1:
        {
            data::reg out;
            out.null=false;
            std::string input=util::input();
            uint32_t start=rt->father->memory.malloc(input.size());
            string_to_array(rt,start,input);
            write_array(rt,out,start,input.size());
            rt->out.push(out);
            break;
        }
    case 2:
        {
            data::reg out;
            out.null=false;
            std::string path=array_to_string(rt,reg_data(p2.offset[0]));
            std::string data=array_to_string(rt,reg_data(p2.offset[1]));
            out.value=util::writeText(path,data);
            rt->out.push(out);
            break;
        }
    case 3:
        {
            data::reg out;
            out.null=false;
            std::string path=array_to_string(rt,reg_data(p2.offset[0]));
            std::string data=array_to_string(rt,reg_data(p2.offset[1]));
            out.value=util::writeBinary(path,data);
            rt->out.push(out);
            break;
        }
    case 4:
        {
            data::reg out;
            out.null=false;
            std::string data=util::readText(array_to_string(rt,p2));
            uint32_t start=rt->father->memory.malloc(data.size());
            string_to_array(rt,start,data);
            write_array(rt,out,start,data.size());
            rt->out.push(out);
            break;
        }
    case 5:
        {
            data::reg out;
            out.null=false;
            std::string data=util::readText(array_to_string(rt,p2));
            uint32_t start=rt->father->memory.malloc(data.size());
            string_to_array(rt,start,data);
            write_array(rt,out,start,data.size());
            rt->out.push(out);
            break;
        }
    case 6:
        {
            data::reg out;
            out.null=false;
            std::string path=array_to_string(rt,p2);
            out.value=util::create(path);
            rt->out.push(out);
            break;
        }
    case 7:
        {
            data::reg out;
            out.null=false;
            std::string path=array_to_string(rt,p2);
            out.value=util::mkdir(path);
            rt->out.push(out);
            break;
        }
    case 8:
        {
            data::reg out;
            out.null=false;
            std::string path=array_to_string(rt,p2);
            out.value=util::rmdir(path);
            rt->out.push(out);
            break;
        }
    case 9:
        {
            data::reg out;
            out.null=false;
            std::string path=array_to_string(rt,p2);
            out.value=util::remove(path);
            rt->out.push(out);
            break;
        }
    case 10:
        {
            data::reg out;
            out.null=false;
            std::string path=array_to_string(rt,p2);
            out.value=util::exists(path);
            rt->out.push(out);
            break;
        }
    case 11:
        {
            data::reg out;
            out.null=false;
            std::string path=array_to_string(rt,p2);
            out.value=util::isFile(path);
            rt->out.push(out);
            break;
        }
    case 12:
        {
            data::reg out;
            out.null=false;
            std::string path=array_to_string(rt,p2);
            out.value=util::isDir(path);
            rt->out.push(out);
            break;
        }
    case 13:
        {
            util::command(array_to_string(rt,p2));
            break;
        }
    case 14:
        {
            data::reg out;
            out.null=false;
            auto list=util::list(array_to_string(rt,p2));
            uint32_t start=rt->father->memory.malloc(list.size());
            for (int i=start;i<start+list.size();i++)
                add_string(rt,reg_data(i),list[i-start]);
            write_array(rt,out,start,list.size());
            break;
        }
    case 15:
        {
            data::reg out;
            out.null=false;
            std::string cwd=util::cwd();
            uint32_t start=rt->father->memory.malloc(cwd.size());
            string_to_array(rt,start,cwd);
            write_array(rt,out,start,cwd.size());
            rt->out.push(out);
            break;
        }
    case 16:
        {
            data::reg out;
            out.null=false;
            std::string homedir=util::homedir();
            uint32_t start=rt->father->memory.malloc(homedir.size());
            string_to_array(rt,start,homedir);
            write_array(rt,out,start,homedir.size());
            rt->out.push(out);
            break;
        }
    case 17:
        {
            util::sleep(p2.value);
            break;
        }
    case 18:
        {
            data::reg out;
            out.null=false;
            auto args=util::args;
            uint32_t start=rt->father->memory.malloc(args.size());
            for (int i=start;i<start+args.size();i++)
                add_string(rt,reg_data(i),args[i-start]);
            write_array(rt,out,start,args.size());
            break;
        }
    case 19:
        {
            data::reg out;
            out.null=false;
            out.value=rt->father->net.connect(array_to_string(rt,p2));
            rt->out.push(out);
            break;
        }
    case 20:
        {
            rt->father->net.send(reg_data(p2.offset[0]).value,array_to_string(rt,reg_data(p2.offset[1])));
            break;
        }
    case 21:
        {
            data::reg out;
            out.null=false;
            std::string data=rt->father->net.recv(reg_data(p2.offset[0]).value,reg_data(p2.offset[1]).value);
            add_string(rt,out,data);
            rt->out.push(out);
            break;
        }
    case 22:
        {
            rt->father->stop();
            break;
        }
    case 23:
        {
            data::reg out;
            out.null=false;
            out.value=gui::open("Slang", "");
            rt->out.push(out);
            break;
        }
    case 24:
        {
            const int id=p2.offset.contains(0)?reg_data(p2.offset[0]).value:p2.value;
            gui::close(id);
            break;
        }
    case 25:
        {
            if(p2.offset.contains(0)&&p2.offset.contains(1))
                gui::render(reg_data(p2.offset[0]).value,array_to_string(rt,reg_data(p2.offset[1])));
            break;
        }
    }
}
INSTRUCTION_TWO_PARAM(in,{
    data::reg oper;
    oper.null=false;
    oper.value=p1;
    in(rt,oper,reg_data(_slot_i(p2)));
})
INSTRUCTION_TWO_PARAM(out,{
    deep_copy(rt,reg_data(_slot_i(p2)),rt->out.top());
    rt->out.pop();
})
void init_native() {
    register_two_param(in,COMMAND_ID_OFFSET(15))
    register_two_param(out,COMMAND_ID_OFFSET(16))
}
