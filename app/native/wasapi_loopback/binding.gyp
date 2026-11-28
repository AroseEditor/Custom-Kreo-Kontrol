{
  "targets": [
    {
      "target_name": "wasapi_loopback",
      "sources": ["addon.cc"],
      "defines": ["NAPI_VERSION=8"],
      "libraries": ["ole32.lib", "oleaut32.lib"],
      "msvs_settings": {
        "VCCLCompilerTool": {
          "ExceptionHandling": 1,
          "AdditionalOptions": ["/std:c++17"]
        }
      }
    }
  ]
}
