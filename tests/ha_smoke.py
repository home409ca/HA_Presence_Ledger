"""Run in the official HA container, on disposable config only."""
import asyncio
from pathlib import Path
from tempfile import TemporaryDirectory
import shutil
import sys
import os

from homeassistant.core import HomeAssistant
from homeassistant.setup import async_setup_component
from homeassistant.data_entry_flow import FlowResultType
from homeassistant.config_entries import SOURCE_USER


async def main():
    with TemporaryDirectory() as folder:
        shutil.copytree(Path(__file__).resolve().parents[1]/"custom_components",Path(folder)/"custom_components")
        sys.path.insert(0,folder)
        hass=HomeAssistant(folder)
        try:
            assert await async_setup_component(hass,"homeassistant",{})
            assert await async_setup_component(hass,"frontend",{})
            assert await async_setup_component(hass,"presence_ledger",{})
            hass.states.async_set("person.demo","Biuro")
            hass.states.async_set("zone.biuro","1",{"friendly_name":"Biuro"})
            flows=hass.config_entries.flow
            result=await flows.async_init("presence_ledger",context={"source":SOURCE_USER})
            for step,values in [
                ("user",{"people":["person.demo"],"retention":"24"}),
                ("person",{"zones":["zone.biuro"]}),
                ("zone",{"kind":"work"}),
            ]:
                assert result["step_id"]==step,result
                result=await flows.async_configure(result["flow_id"],values)
            assert result["type"]==FlowResultType.CREATE_ENTRY,result
            await hass.async_block_till_done()
            entry=result["result"]
            assert entry.state.value=="loaded",entry.state
            result=await hass.services.async_call("presence_ledger","manage",
                {"operation":"read","data":{"from":"2026-01-01","to":"2026-01-31"}},
                blocking=True,return_response=True)
            assert result["result"]["config"]["people"]["person.demo"]["zones"]=={"zone.biuro":"work"}
            hass.states.async_set("person.second","home")
            hass.states.async_set("zone.care","1",{"friendly_name":"Opieka"})
            options=hass.config_entries.options
            flow=await options.async_init(entry.entry_id)
            for step,values in [
                ("init",{"person":"person.second"}),
                ("assign",{"active":True,"zones":["zone.care"],"sources":[]}),
                ("kind",{"kind":"care"}),
            ]:
                assert flow["step_id"]==step,flow
                flow=await options.async_configure(flow["flow_id"],values)
            assert flow["type"]==FlowResultType.CREATE_ENTRY,flow
            assert entry.runtime_data.ledger.config["people"]["person.second"]["zones"]=={"zone.care":"care"}
            assert await hass.config_entries.async_reload(entry.entry_id)
            assert await hass.config_entries.async_unload(entry.entry_id)
        finally:
            await hass.async_stop(force=True)


if __name__=="__main__":
    asyncio.run(main())
