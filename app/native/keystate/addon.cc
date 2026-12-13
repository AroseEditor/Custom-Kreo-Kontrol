#include <node_api.h>
#include <windows.h>

static napi_value Poll(napi_env env, napi_callback_info info) {
  napi_value result;
  napi_create_array(env, &result);
  uint32_t count = 0;
  for (int vk = 1; vk < 256; vk++) {
    SHORT state = GetAsyncKeyState(vk);
    if (state & 0x8000) {
      napi_value entry;
      napi_create_uint32(env, (uint32_t)vk, &entry);
      napi_set_element(env, result, count++, entry);
    }
  }
  return result;
}

static napi_value Init(napi_env env, napi_value exports) {
  napi_value pollFn;
  napi_create_function(env, nullptr, 0, Poll, nullptr, &pollFn);
  napi_set_named_property(env, exports, "poll", pollFn);
  return exports;
}

NAPI_MODULE(NODE_GYP_MODULE_NAME, Init)
