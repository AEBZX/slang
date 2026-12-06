cmake_minimum_required(VERSION 3.20)
project(slang LANGUAGES CXX)
set(CMAKE_EXPORT_COMPILE_COMMANDS ON)
if (CMAKE_SOURCE_DIR STREQUAL CMAKE_BINARY_DIR)
    message(FATAL_ERROR "禁止在源码目录内构建!请使用: cmake -B build")
endif ()
set(CMAKE_CXX_STANDARD 20)
set(CMAKE_CXX_STANDARD_REQUIRED ON)
set(CMAKE_CXX_EXTENSIONS OFF)
if (NOT CMAKE_BUILD_TYPE AND NOT CMAKE_CONFIGURATION_TYPES)
    set(CMAKE_BUILD_TYPE Debug CACHE STRING "Build type" FORCE)
endif ()
option(SLANG_BUILD_TESTS "构建测试(vm_test)" ON)

#WebView2 SDK:只用于生成单一 exe 内嵌 Loader,不复制任何 DLL 到输出目录
set(SLANG_WEBVIEW2_FOUND FALSE)
set(SLANG_GUI_RESOURCE "")
if(WIN32)
    set(_wv2_root "$ENV{SLANG_WEBVIEW2_DIR}")
    if(NOT _wv2_root)
        file(GLOB _wv2_candidates
                "$ENV{USERPROFILE}/.nuget/packages/microsoft.web.webview2/*/build/native")
        if(_wv2_candidates)
            list(SORT _wv2_candidates)
            list(REVERSE _wv2_candidates)
            list(GET _wv2_candidates 0 _wv2_root)
        endif()
    endif()
    if(_wv2_root)
        set(_wv2_inc "${_wv2_root}/include")
        if(CMAKE_SIZEOF_VOID_P EQUAL 8)
            set(_wv2_loader "${_wv2_root}/x64/WebView2Loader.dll")
        else()
            set(_wv2_loader "${_wv2_root}/x86/WebView2Loader.dll")
        endif()
        if(EXISTS "${_wv2_inc}/WebView2.h" AND EXISTS "${_wv2_loader}")
            set(SLANG_WEBVIEW2_FOUND TRUE)
            set(SLANG_WEBVIEW2_INCLUDE "${_wv2_inc}")
            set(SLANG_WEBVIEW2_LOADER "${_wv2_loader}")
            message(STATUS "WebView2 SDK found: ${_wv2_root}")
        endif()
    endif()
endif()
if(SLANG_WEBVIEW2_FOUND)
    enable_language(RC)
    file(TO_CMAKE_PATH "${SLANG_WEBVIEW2_LOADER}" SLANG_WEBVIEW2_LOADER_RC)
    configure_file("${CMAKE_CURRENT_SOURCE_DIR}/gui_loader.rc.in"
            "${CMAKE_CURRENT_BINARY_DIR}/gui_loader.rc" @ONLY)
    set(SLANG_GUI_RESOURCE "${CMAKE_CURRENT_BINARY_DIR}/gui_loader.rc")
else()
    message(STATUS "WebView2 SDK 未找到,GUI 命令 23/24/25 使用无窗口占位后端")
endif()

set(SLANG_VM_SOURCES lib/utils.cpp
        main.h
        lib/data.cpp
        lib/runtime.cpp
        lib/ins/instruction.h
        lib/ins/data.cpp
        lib/ins/control.cpp
        lib/ins/calculate.cpp
        lib/ins/native.cpp
        lib/decode.cpp
        lib/gui.cpp
        ${SLANG_GUI_RESOURCE})

function(slang_static_runtime target)
    if (MINGW)
        target_link_options(${target} PRIVATE
                -static
                -static-libgcc
                -static-libstdc++
                -Wl,--defsym,__ms_vsnprintf=_vsnprintf
                -Wl,--defsym,__intrinsic_setjmpex=_setjmpex)
    elseif (MSVC)
        set_property(TARGET ${target} PROPERTY MSVC_RUNTIME_LIBRARY
                "MultiThreaded$<$<CONFIG:Debug>:Debug>")
    endif ()
endfunction()
function(slang_check_single_exe target)
    if (MINGW)
        find_program(SLANG_OBJDUMP objdump)
        if (SLANG_OBJDUMP)
            add_custom_command(TARGET ${target} POST_BUILD
                    COMMAND ${CMAKE_COMMAND}
                    -DOBJDUMP=${SLANG_OBJDUMP}
                    -DEXE=$<TARGET_FILE:${target}>
                    -P ${CMAKE_CURRENT_SOURCE_DIR}/cmake/check_single_exe.cmake
                    VERBATIM)
        else ()
            message(WARNING "没找到 objdump,跳过单文件校验")
        endif ()
    endif ()
endfunction()

add_executable(vm main.cpp ${SLANG_VM_SOURCES})
if (WIN32)
    target_link_libraries(vm PRIVATE ws2_32 ole32 oleaut32)
endif ()
if(SLANG_WEBVIEW2_FOUND)
    target_include_directories(vm PRIVATE ${SLANG_WEBVIEW2_INCLUDE})
    target_compile_definitions(vm PRIVATE SLANG_WEBVIEW2 SLANG_WEBVIEW2_EMBEDDED)
endif()
slang_static_runtime(vm)
slang_check_single_exe(vm)

if (NOT SLANG_BUILD_TESTS)
    return()
endif ()

find_package(Catch2 3 QUIET)
if (NOT Catch2_FOUND)
    include(FetchContent)
    FetchContent_Declare(
            Catch2
            GIT_REPOSITORY https://github.com/catchorg/Catch2.git
            GIT_TAG v3.7.1
    )
    FetchContent_MakeAvailable(Catch2)
endif ()
enable_testing()
include(Catch)
file(GLOB_RECURSE SLANG_VM_TEST_SOURCES CONFIGURE_DEPENDS
        test/unit/*.test.cpp
        test/integration/*.test.cpp
        test/system/*.test.cpp)
if (NOT SLANG_VM_TEST_SOURCES)
    message(FATAL_ERROR "没有找到任何测试文件")
endif ()
add_executable(vm_test ${SLANG_VM_TEST_SOURCES} ${SLANG_VM_SOURCES})
target_link_libraries(vm_test PRIVATE Catch2::Catch2WithMain)
if (WIN32)
    target_link_libraries(vm_test PRIVATE ws2_32 ole32 oleaut32)
endif ()
if(SLANG_WEBVIEW2_FOUND)
    target_include_directories(vm_test PRIVATE ${SLANG_WEBVIEW2_INCLUDE})
    target_compile_definitions(vm_test PRIVATE SLANG_WEBVIEW2 SLANG_WEBVIEW2_EMBEDDED)
endif()
slang_static_runtime(vm_test)
slang_check_single_exe(vm_test)
if (WIN32)
    add_test(NAME vm_test COMMAND vm_test)
else ()
    catch_discover_tests(vm_test)
endif ()
if (WIN32)
    set(SLANG_SYSTEM_PATH "$ENV{SystemRoot}/System32;$ENV{SystemRoot}")
else ()
    set(SLANG_SYSTEM_PATH "/usr/bin:/bin")
endif ()
add_test(NAME vm_standalone
        COMMAND ${CMAKE_COMMAND} -E env "PATH=${SLANG_SYSTEM_PATH}"
        $<TARGET_FILE:vm_test> "[utils]")
add_test(NAME vm_exe_standalone
        COMMAND ${CMAKE_COMMAND} -E env "PATH=${SLANG_SYSTEM_PATH}" $<TARGET_FILE:vm>)
