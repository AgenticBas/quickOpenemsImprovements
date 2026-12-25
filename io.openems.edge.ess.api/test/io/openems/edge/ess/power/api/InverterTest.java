package io.openems.edge.ess.power.api;

import static io.openems.edge.common.type.Phase.SingleOrAllPhase.L1;
import static io.openems.edge.common.type.Phase.SingleOrAllPhase.L2;
import static io.openems.edge.common.type.Phase.SingleOrAllPhase.L3;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import java.util.List;
import java.util.stream.Stream;

import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.EnumSource;

import io.openems.edge.common.type.Phase.SinglePhase;
import io.openems.edge.ess.api.ManagedSinglePhaseEss;

class InverterTest {

	@ParameterizedTest
	@EnumSource(SinglePhase.class)
	void testSinglePhaseEssInAsymmetricMode(SinglePhase phase) {
		final var ess = mock(ManagedSinglePhaseEss.class);
		when(ess.id()).thenReturn("ess0");
		when(ess.getPhase()).thenReturn(phase);

		final var inverters = Inverter.of(false, ess, EssType.SINGLE_PHASE);

		// One inverter per phase; only the connected phase is a real inverter
		assertEquals(List.of(L1, L2, L3), Stream.of(inverters).map(Inverter::getPhase).toList());
		assertEquals(List.of(phase.toSingleOrAllPhase), Stream.of(inverters) //
				.filter(SinglePhaseInverter.class::isInstance) //
				.map(Inverter::getPhase) //
				.toList());
	}
}
