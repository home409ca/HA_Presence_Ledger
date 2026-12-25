"""One aggregate data quality flag, without person identifiers."""
from homeassistant.components.binary_sensor import BinarySensorEntity, BinarySensorDeviceClass


async def async_setup_entry(hass,entry,async_add_entities):
    async_add_entities([SourceProblem(entry)])


class SourceProblem(BinarySensorEntity):
    _attr_device_class=BinarySensorDeviceClass.PROBLEM
    _attr_should_poll=False
    _attr_name="Ewidencja obecności – brak źródła lub strefy"

    def __init__(self,entry):
        self._attr_unique_id=entry.entry_id+"_problem"
        self.runtime=entry.runtime_data

    async def async_added_to_hass(self):
        self.runtime.listeners.add(self.async_write_ha_state)
        self.async_on_remove(lambda:self.runtime.listeners.discard(self.async_write_ha_state))

    @property
    def is_on(self):
        return any(e not in self.runtime.states for p in self.runtime.ledger.config["people"].values()
                   if p["active"] for e in [*p["sources"],*p["zones"]])
