{
  "targets": [
    {
      "target_name": "keystate",
      "sources": ["addon.cc"],
      "defines": ["NAPI_VERSION=8"],
      "libraries": ["user32.lib"],
      "msvs_settings": {
        "VCCLCompilerTool": {
          "ExceptionHandling": 1,
          "AdditionalOptions": ["/std:c++17"]
        }
      }
    }
  ]
}
