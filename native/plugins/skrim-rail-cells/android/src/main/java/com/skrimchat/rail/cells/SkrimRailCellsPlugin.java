package com.skrimchat.rail.cells;

import android.Manifest;
import android.annotation.SuppressLint;
import android.content.Context;
import android.os.Build;
import android.telephony.CellIdentityGsm;
import android.telephony.CellIdentityLte;
import android.telephony.CellIdentityNr;
import android.telephony.CellIdentityWcdma;
import android.telephony.CellInfo;
import android.telephony.CellInfoGsm;
import android.telephony.CellInfoLte;
import android.telephony.CellInfoNr;
import android.telephony.CellInfoWcdma;
import android.telephony.TelephonyManager;

import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;

import java.util.List;

/**
 * Skrim Rail round 14: the phone tower this Android phone is registered on,
 * as radio / mcc / mnc / lac (or tac) / cid. The app sends it to SkrimChat's
 * server, which looks the tower up and treats it as a rough place. Nothing is
 * kept on the phone.
 */
@CapacitorPlugin(
    name = "SkrimRailCells",
    permissions = { @Permission(alias = "location", strings = { Manifest.permission.ACCESS_FINE_LOCATION }) }
)
public class SkrimRailCellsPlugin extends Plugin {

    private static int parse(String s) {
        if (s == null) return -1;
        try { return Integer.parseInt(s); } catch (NumberFormatException e) { return -1; }
    }

    @SuppressLint("MissingPermission")
    @PluginMethod
    public void servingCell(PluginCall call) {
        if (getPermissionState("location") != PermissionState.GRANTED) {
            call.reject("Location permission is needed", "NOT_AUTHORIZED");
            return;
        }
        TelephonyManager tm = (TelephonyManager) getContext().getSystemService(Context.TELEPHONY_SERVICE);
        List<CellInfo> cells;
        try {
            cells = tm == null ? null : tm.getAllCellInfo();
        } catch (SecurityException e) {
            call.reject("Location permission is needed", "NOT_AUTHORIZED");
            return;
        }
        JSObject out = new JSObject();
        if (cells != null) {
            for (CellInfo info : cells) {
                if (!info.isRegistered()) continue;
                JSObject c = describe(info);
                if (c != null) {
                    out.put("cell", c);
                    call.resolve(out);
                    return;
                }
            }
        }
        out.put("cell", JSObject.NULL);
        call.resolve(out);
    }

    private JSObject describe(CellInfo info) {
        JSObject c = new JSObject();
        if (info instanceof CellInfoLte) {
            CellIdentityLte id = ((CellInfoLte) info).getCellIdentity();
            c.put("radio", "LTE");
            c.put("mcc", Build.VERSION.SDK_INT >= 28 ? parse(id.getMccString()) : id.getMcc());
            c.put("mnc", Build.VERSION.SDK_INT >= 28 ? parse(id.getMncString()) : id.getMnc());
            c.put("lac", id.getTac());
            c.put("cid", id.getCi());
        } else if (info instanceof CellInfoGsm) {
            CellIdentityGsm id = ((CellInfoGsm) info).getCellIdentity();
            c.put("radio", "GSM");
            c.put("mcc", Build.VERSION.SDK_INT >= 28 ? parse(id.getMccString()) : id.getMcc());
            c.put("mnc", Build.VERSION.SDK_INT >= 28 ? parse(id.getMncString()) : id.getMnc());
            c.put("lac", id.getLac());
            c.put("cid", id.getCid());
        } else if (info instanceof CellInfoWcdma) {
            CellIdentityWcdma id = ((CellInfoWcdma) info).getCellIdentity();
            c.put("radio", "UMTS");
            c.put("mcc", Build.VERSION.SDK_INT >= 28 ? parse(id.getMccString()) : id.getMcc());
            c.put("mnc", Build.VERSION.SDK_INT >= 28 ? parse(id.getMncString()) : id.getMnc());
            c.put("lac", id.getLac());
            c.put("cid", id.getCid());
        } else if (Build.VERSION.SDK_INT >= 29 && info instanceof CellInfoNr) {
            CellIdentityNr id = (CellIdentityNr) ((CellInfoNr) info).getCellIdentity();
            c.put("radio", "NR");
            c.put("mcc", parse(id.getMccString()));
            c.put("mnc", parse(id.getMncString()));
            c.put("lac", id.getTac());
            c.put("cid", id.getNci());
        } else {
            return null;
        }
        // unknown values come back as Integer.MAX_VALUE or -1
        if (c.getInteger("mcc", -1) <= 0 || c.getInteger("lac", -1) < 0 || c.getInteger("lac", -1) == Integer.MAX_VALUE) return null;
        Object cid = c.opt("cid");
        if (cid instanceof Integer && ((Integer) cid < 0 || (Integer) cid == Integer.MAX_VALUE)) return null;
        if (cid instanceof Long && ((Long) cid < 0 || (Long) cid == Long.MAX_VALUE)) return null;
        return c;
    }
}
