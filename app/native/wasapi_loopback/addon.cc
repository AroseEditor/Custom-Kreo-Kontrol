#define _WIN32_DCOM
#include <node_api.h>
#include <windows.h>
#include <mmdeviceapi.h>
#include <audioclient.h>
#include <functiondiscoverykeys_devpkey.h>
#include <wrl/client.h>
#include <thread>
#include <mutex>
#include <atomic>
#include <vector>
#include <string>

using Microsoft::WRL::ComPtr;

struct CaptureState {
  std::thread worker;
  std::atomic<bool> running{false};
  std::mutex bufMutex;
  std::vector<float> ring;
  UINT32 sampleRate = 48000;
  UINT32 channels = 2;
  std::string lastError;
};

static CaptureState g_state;

static std::wstring Utf8ToWide(const std::string &s) {
  if (s.empty()) return L"";
  int size = MultiByteToWideChar(CP_UTF8, 0, s.c_str(), (int)s.size(), nullptr, 0);
  std::wstring out(size, 0);
  MultiByteToWideChar(CP_UTF8, 0, s.c_str(), (int)s.size(), &out[0], size);
  return out;
}

static std::string WideToUtf8(const std::wstring &s) {
  if (s.empty()) return "";
  int size = WideCharToMultiByte(CP_UTF8, 0, s.c_str(), (int)s.size(), nullptr, 0, nullptr, nullptr);
  std::string out(size, 0);
  WideCharToMultiByte(CP_UTF8, 0, s.c_str(), (int)s.size(), &out[0], size, nullptr, nullptr);
  return out;
}

static void CaptureThreadMain(std::wstring deviceId) {
  HRESULT hrInit = CoInitializeEx(nullptr, COINIT_MULTITHREADED);
  bool weInit = SUCCEEDED(hrInit);

  ComPtr<IMMDeviceEnumerator> enumerator;
  ComPtr<IMMDevice> device;
  ComPtr<IAudioClient> audioClient;
  ComPtr<IAudioCaptureClient> captureClient;
  WAVEFORMATEX *mixFormat = nullptr;

  auto fail = [&](const char *msg) {
    std::lock_guard<std::mutex> lock(g_state.bufMutex);
    g_state.lastError = msg;
    g_state.running = false;
  };

  HRESULT hr = CoCreateInstance(__uuidof(MMDeviceEnumerator), nullptr, CLSCTX_ALL,
                                 __uuidof(IMMDeviceEnumerator), (void **)enumerator.GetAddressOf());
  if (FAILED(hr)) { fail("CoCreateInstance(MMDeviceEnumerator) failed"); if (weInit) CoUninitialize(); return; }

  if (!deviceId.empty()) {
    hr = enumerator->GetDevice(deviceId.c_str(), device.GetAddressOf());
  }
  if (deviceId.empty() || FAILED(hr)) {
    hr = enumerator->GetDefaultAudioEndpoint(eRender, eConsole, device.GetAddressOf());
  }
  if (FAILED(hr)) { fail("GetDevice/GetDefaultAudioEndpoint failed"); if (weInit) CoUninitialize(); return; }

  hr = device->Activate(__uuidof(IAudioClient), CLSCTX_ALL, nullptr, (void **)audioClient.GetAddressOf());
  if (FAILED(hr)) { fail("Activate(IAudioClient) failed"); if (weInit) CoUninitialize(); return; }

  hr = audioClient->GetMixFormat(&mixFormat);
  if (FAILED(hr)) { fail("GetMixFormat failed"); if (weInit) CoUninitialize(); return; }

  {
    std::lock_guard<std::mutex> lock(g_state.bufMutex);
    g_state.sampleRate = mixFormat->nSamplesPerSec;
    g_state.channels = mixFormat->nChannels;
  }

  REFERENCE_TIME hnsBufferDuration = 2000000;
  hr = audioClient->Initialize(AUDCLNT_SHAREMODE_SHARED, AUDCLNT_STREAMFLAGS_LOOPBACK,
                                hnsBufferDuration, 0, mixFormat, nullptr);
  if (FAILED(hr)) {
    fail("Initialize(LOOPBACK) failed");
    CoTaskMemFree(mixFormat);
    if (weInit) CoUninitialize();
    return;
  }

  hr = audioClient->GetService(__uuidof(IAudioCaptureClient), (void **)captureClient.GetAddressOf());
  if (FAILED(hr)) { fail("GetService(IAudioCaptureClient) failed"); CoTaskMemFree(mixFormat); if (weInit) CoUninitialize(); return; }

  bool isFloat = false;
  if (mixFormat->wFormatTag == WAVE_FORMAT_IEEE_FLOAT) {
    isFloat = true;
  } else if (mixFormat->wFormatTag == WAVE_FORMAT_EXTENSIBLE) {
    WAVEFORMATEXTENSIBLE *ext = (WAVEFORMATEXTENSIBLE *)mixFormat;
    isFloat = (ext->SubFormat == KSDATAFORMAT_SUBTYPE_IEEE_FLOAT);
  }
  UINT32 bitsPerSample = mixFormat->wBitsPerSample;
  UINT32 channels = mixFormat->nChannels;

  hr = audioClient->Start();
  if (FAILED(hr)) { fail("Start failed"); CoTaskMemFree(mixFormat); if (weInit) CoUninitialize(); return; }

  while (g_state.running.load()) {
    UINT32 packetLength = 0;
    hr = captureClient->GetNextPacketSize(&packetLength);
    if (FAILED(hr)) break;

    while (packetLength != 0) {
      BYTE *data = nullptr;
      UINT32 numFrames = 0;
      DWORD flags = 0;
      hr = captureClient->GetBuffer(&data, &numFrames, &flags, nullptr, nullptr);
      if (FAILED(hr)) break;

      std::vector<float> frame(numFrames * channels);
      bool silent = (flags & AUDCLNT_BUFFERFLAGS_SILENT) != 0;
      for (UINT32 i = 0; i < numFrames * channels; i++) {
        if (silent) {
          frame[i] = 0.0f;
        } else if (isFloat && bitsPerSample == 32) {
          frame[i] = reinterpret_cast<float *>(data)[i];
        } else if (!isFloat && bitsPerSample == 16) {
          frame[i] = reinterpret_cast<int16_t *>(data)[i] / 32768.0f;
        } else if (!isFloat && bitsPerSample == 32) {
          frame[i] = reinterpret_cast<int32_t *>(data)[i] / 2147483648.0f;
        } else {
          frame[i] = 0.0f;
        }
      }

      {
        std::lock_guard<std::mutex> lock(g_state.bufMutex);
        g_state.ring.insert(g_state.ring.end(), frame.begin(), frame.end());
        const size_t maxSamples = 48000 * 2 * 2;
        if (g_state.ring.size() > maxSamples) {
          g_state.ring.erase(g_state.ring.begin(), g_state.ring.begin() + (g_state.ring.size() - maxSamples));
        }
      }

      captureClient->ReleaseBuffer(numFrames);
      hr = captureClient->GetNextPacketSize(&packetLength);
      if (FAILED(hr)) break;
    }
    Sleep(8);
  }

  audioClient->Stop();
  CoTaskMemFree(mixFormat);
  if (weInit) CoUninitialize();
}

static napi_value StartCapture(napi_env env, napi_callback_info info) {
  size_t argc = 1;
  napi_value args[1];
  napi_get_cb_info(env, info, &argc, args, nullptr, nullptr);

  std::string deviceIdUtf8;
  if (argc > 0) {
    napi_valuetype t;
    napi_typeof(env, args[0], &t);
    if (t == napi_string) {
      size_t len = 0;
      napi_get_value_string_utf8(env, args[0], nullptr, 0, &len);
      deviceIdUtf8.resize(len);
      napi_get_value_string_utf8(env, args[0], &deviceIdUtf8[0], len + 1, &len);
    }
  }

  if (g_state.running.load()) {
    if (g_state.worker.joinable()) g_state.worker.join();
  }

  {
    std::lock_guard<std::mutex> lock(g_state.bufMutex);
    g_state.ring.clear();
    g_state.lastError.clear();
  }
  g_state.running = true;
  std::wstring wDeviceId = Utf8ToWide(deviceIdUtf8);
  g_state.worker = std::thread(CaptureThreadMain, wDeviceId);

  napi_value result;
  napi_get_boolean(env, true, &result);
  return result;
}

static napi_value StopCapture(napi_env env, napi_callback_info info) {
  g_state.running = false;
  if (g_state.worker.joinable()) g_state.worker.join();
  napi_value result;
  napi_get_boolean(env, true, &result);
  return result;
}

static napi_value ReadCapture(napi_env env, napi_callback_info info) {
  std::vector<float> out;
  {
    std::lock_guard<std::mutex> lock(g_state.bufMutex);
    out.swap(g_state.ring);
  }
  napi_value buffer;
  void *data;
  napi_create_buffer(env, out.size() * sizeof(float), &data, &buffer);
  if (!out.empty()) memcpy(data, out.data(), out.size() * sizeof(float));
  return buffer;
}

static napi_value GetFormat(napi_env env, napi_callback_info info) {
  napi_value obj;
  napi_create_object(env, &obj);
  napi_value sr, ch, err, running;
  {
    std::lock_guard<std::mutex> lock(g_state.bufMutex);
    napi_create_uint32(env, g_state.sampleRate, &sr);
    napi_create_uint32(env, g_state.channels, &ch);
    napi_create_string_utf8(env, g_state.lastError.c_str(), NAPI_AUTO_LENGTH, &err);
  }
  napi_get_boolean(env, g_state.running.load(), &running);
  napi_set_named_property(env, obj, "sampleRate", sr);
  napi_set_named_property(env, obj, "channels", ch);
  napi_set_named_property(env, obj, "error", err);
  napi_set_named_property(env, obj, "running", running);
  return obj;
}

static napi_value ListRenderDevices(napi_env env, napi_callback_info info) {
  napi_value arr;
  napi_create_array(env, &arr);

  HRESULT hrInit = CoInitializeEx(nullptr, COINIT_APARTMENTTHREADED);
  bool weInit = SUCCEEDED(hrInit);

  ComPtr<IMMDeviceEnumerator> enumerator;
  HRESULT hr = CoCreateInstance(__uuidof(MMDeviceEnumerator), nullptr, CLSCTX_ALL,
                                 __uuidof(IMMDeviceEnumerator), (void **)enumerator.GetAddressOf());
  if (FAILED(hr)) {
    if (weInit) CoUninitialize();
    return arr;
  }

  ComPtr<IMMDevice> defaultDevice;
  std::wstring defaultId;
  if (SUCCEEDED(enumerator->GetDefaultAudioEndpoint(eRender, eConsole, defaultDevice.GetAddressOf()))) {
    LPWSTR id = nullptr;
    if (SUCCEEDED(defaultDevice->GetId(&id))) {
      defaultId = id;
      CoTaskMemFree(id);
    }
  }

  ComPtr<IMMDeviceCollection> collection;
  hr = enumerator->EnumAudioEndpoints(eRender, DEVICE_STATE_ACTIVE, collection.GetAddressOf());
  if (FAILED(hr)) {
    if (weInit) CoUninitialize();
    return arr;
  }

  UINT count = 0;
  collection->GetCount(&count);
  uint32_t idx = 0;
  for (UINT i = 0; i < count; i++) {
    ComPtr<IMMDevice> dev;
    if (FAILED(collection->Item(i, dev.GetAddressOf()))) continue;

    LPWSTR idWide = nullptr;
    if (FAILED(dev->GetId(&idWide))) continue;
    std::wstring idStr = idWide;
    CoTaskMemFree(idWide);

    ComPtr<IPropertyStore> store;
    std::wstring nameStr = L"(unknown device)";
    if (SUCCEEDED(dev->OpenPropertyStore(STGM_READ, store.GetAddressOf()))) {
      PROPVARIANT varName;
      PropVariantInit(&varName);
      if (SUCCEEDED(store->GetValue(PKEY_Device_FriendlyName, &varName)) && varName.vt == VT_LPWSTR) {
        nameStr = varName.pwszVal;
      }
      PropVariantClear(&varName);
    }

    napi_value obj;
    napi_create_object(env, &obj);
    napi_value idVal, nameVal, isDefaultVal;
    napi_create_string_utf8(env, WideToUtf8(idStr).c_str(), NAPI_AUTO_LENGTH, &idVal);
    napi_create_string_utf8(env, WideToUtf8(nameStr).c_str(), NAPI_AUTO_LENGTH, &nameVal);
    napi_get_boolean(env, idStr == defaultId, &isDefaultVal);
    napi_set_named_property(env, obj, "id", idVal);
    napi_set_named_property(env, obj, "name", nameVal);
    napi_set_named_property(env, obj, "isDefault", isDefaultVal);
    napi_set_element(env, arr, idx++, obj);
  }

  if (weInit) CoUninitialize();
  return arr;
}

static napi_value Init(napi_env env, napi_value exports) {
  napi_value startFn, stopFn, readFn, formatFn, listFn;
  napi_create_function(env, nullptr, 0, StartCapture, nullptr, &startFn);
  napi_create_function(env, nullptr, 0, StopCapture, nullptr, &stopFn);
  napi_create_function(env, nullptr, 0, ReadCapture, nullptr, &readFn);
  napi_create_function(env, nullptr, 0, GetFormat, nullptr, &formatFn);
  napi_create_function(env, nullptr, 0, ListRenderDevices, nullptr, &listFn);
  napi_set_named_property(env, exports, "start", startFn);
  napi_set_named_property(env, exports, "stop", stopFn);
  napi_set_named_property(env, exports, "read", readFn);
  napi_set_named_property(env, exports, "getFormat", formatFn);
  napi_set_named_property(env, exports, "listRenderDevices", listFn);
  return exports;
}

NAPI_MODULE(NODE_GYP_MODULE_NAME, Init)
