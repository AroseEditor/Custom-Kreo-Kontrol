function hex(ptr, len) {
    var bytes = [];
    for (var i = 0; i < len; i++) {
        bytes.push(('0' + ptr.add(i).readU8().toString(16)).slice(-2));
    }
    return bytes.join(' ');
}

function log(tag, obj) {
    send({ tag: tag, data: obj });
}

var hid = Process.getModuleByName('hid.dll');
var kernel32 = Process.getModuleByName('kernel32.dll');

var HidD_SetFeature = hid.getExportByName('HidD_SetFeature');
var HidD_GetFeature = hid.getExportByName('HidD_GetFeature');
var WriteFile = kernel32.getExportByName('WriteFile');
var ReadFile = kernel32.getExportByName('ReadFile');
var DeviceIoControl = kernel32.getExportByName('DeviceIoControl');
var CreateFileW = kernel32.getExportByName('CreateFileW');

var handleToPath = {};

Interceptor.attach(CreateFileW, {
    onEnter: function (args) {
        this.path = args[0].readUtf16String();
    },
    onLeave: function (retval) {
        if (!retval.equals(ptr(-1))) {
            handleToPath[retval.toString()] = this.path;
            if (this.path && this.path.toLowerCase().indexOf('hid') !== -1) {
                log('CreateFileW', { handle: retval.toString(), path: this.path });
            }
        }
    }
});

Interceptor.attach(HidD_SetFeature, {
    onEnter: function (args) {
        var handle = args[0];
        var buf = args[1];
        var len = args[2].toInt32();
        log('HidD_SetFeature', {
            handle: handle.toString(),
            path: handleToPath[handle.toString()] || null,
            len: len,
            bytes: hex(buf, len)
        });
    },
    onLeave: function (retval) {
        log('HidD_SetFeature.ret', { ok: !retval.isNull() });
    }
});

Interceptor.attach(HidD_GetFeature, {
    onEnter: function (args) {
        this.handle = args[0];
        this.buf = args[1];
        this.len = args[2].toInt32();
    },
    onLeave: function (retval) {
        log('HidD_GetFeature', {
            handle: this.handle.toString(),
            path: handleToPath[this.handle.toString()] || null,
            len: this.len,
            ok: !retval.isNull(),
            bytes: retval.isNull() ? null : hex(this.buf, this.len)
        });
    }
});

Interceptor.attach(WriteFile, {
    onEnter: function (args) {
        var handle = args[0];
        var path = handleToPath[handle.toString()];
        if (!path || path.toLowerCase().indexOf('hid') === -1) {
            this.skip = true;
            return;
        }
        this.skip = false;
        var buf = args[1];
        var len = args[2].toInt32();
        log('WriteFile', { handle: handle.toString(), path: path, len: len, bytes: hex(buf, len) });
    }
});

Interceptor.attach(ReadFile, {
    onEnter: function (args) {
        var handle = args[0];
        var path = handleToPath[handle.toString()];
        if (!path || path.toLowerCase().indexOf('hid') === -1) {
            this.skip = true;
            return;
        }
        this.skip = false;
        this.buf = args[1];
        this.len = args[2].toInt32();
        this.path = path;
        this.handle = handle;
    },
    onLeave: function (retval) {
        if (this.skip) return;
        log('ReadFile', {
            handle: this.handle.toString(),
            path: this.path,
            ok: !retval.isNull(),
            bytes: retval.isNull() ? null : hex(this.buf, this.len)
        });
    }
});

Interceptor.attach(DeviceIoControl, {
    onEnter: function (args) {
        var handle = args[0];
        var path = handleToPath[handle.toString()];
        if (!path || path.toLowerCase().indexOf('hid') === -1) {
            this.skip = true;
            return;
        }
        this.skip = false;
        this.code = args[1].toInt32();
        this.inBuf = args[2];
        this.inLen = args[3].toInt32();
        this.outBuf = args[4];
        this.outLenPtr = args[5];
    },
    onLeave: function (retval) {
        if (this.skip) return;
        log('DeviceIoControl', {
            ioctl: '0x' + this.code.toString(16),
            inLen: this.inLen,
            inBytes: this.inLen > 0 ? hex(this.inBuf, this.inLen) : null
        });
    }
});

log('status', { msg: 'hid_sniff attached' });
